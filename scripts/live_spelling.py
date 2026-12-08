import time
import threading
from pathlib import Path
import cv2
import mediapipe as mp
import numpy as np
import pyttsx3
import joblib
from tensorflow.keras.models import load_model
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from mediapipe.tasks.python import BaseOptions
from mediapipe.tasks.python.vision import HandLandmarker, HandLandmarkerOptions, RunningMode

STABLE_FRAMES = 15
DONE_FRAMES = 10
SPACE_FRAMES = 5
MOTION_THRESHOLD = 0.025
MIN_CONFIDENCE = 0.75
NUM_HANDS = 2
NUM_LANDMARKS = 21
NUM_COORDS = 3
FEATS_PER_HAND = NUM_LANDMARKS * NUM_COORDS
ROW_LENGTH = NUM_HANDS * FEATS_PER_HAND
MAX_HISTORY = 10
FIXED_LEN = 60
PREDICT_EVERY = 3

BASE_DIR = Path(__file__).resolve().parents[1]
MODEL_PATH = BASE_DIR / "models" / "rf_model_normalized.pkl"
HAND_MODEL_PATH = BASE_DIR / "scripts" / "hand_landmarker.task"
LSTM_MODEL_PATH = BASE_DIR / "models" / "word_model_v2.h5"
LABELS_PATH = BASE_DIR / "data" / "words" / "class_names_v2.npy"

clf = joblib.load(MODEL_PATH)
model = load_model(LSTM_MODEL_PATH)
class_names = np.load(LABELS_PATH, allow_pickle=True)

options = HandLandmarkerOptions(
    base_options=BaseOptions(model_asset_path=str(HAND_MODEL_PATH)),
    running_mode=RunningMode.VIDEO,
    num_hands=NUM_HANDS,
    min_hand_detection_confidence=0.4,
    min_tracking_confidence=0.4,
)
detector = HandLandmarker.create_from_options(options)

cap = cv2.VideoCapture(0)
if not cap.isOpened():
    print("ERROR: Could not open webcam.")
    detector.close()
    exit(1)

HAND_CONNECTIONS = [
    (0,1),(1,2),(2,3),(3,4),
    (0,5),(5,6),(6,7),(7,8),
    (0,9),(9,10),(10,11),(11,12),
    (0,13),(13,14),(14,15),(15,16),
    (0,17),(17,18),(18,19),(19,20),
    (5,9),(9,13),(13,17),
]

word_buffer = []
current_letter = ""
current_conf = 0.0
prev_prediction = ""
stable_count = 0
last_committed = ""
prev_row = None
trigger_count = 0
last_spoken = ""

word_history = []
history_index = -1
mode = "letter"
history_mode = False

buffer = []
frame_count = 0

# ============================================================
# ---------------------- MODE SELECTION ----------------------
mode = "letter"  # default mode: Letter Mode
menu_shown = True

# ============================================================
# ---------------------- UI THEME LAYER ----------------------
# ============================================================
# Design language: dark glass dashboard. Real backdrop blur (not fake
# alpha rectangles) behind every card, a cyan->violet gradient glow ring
# for the detected letter (Apple Watch activity ring style), soft
# multi-layer shadows, subtle vignette, and Poppins throughout with
# tracked (letter-spaced) uppercase labels for a premium feel.
#
# Fonts ship next to this script in a "fonts" folder. If that folder is
# missing, falls back to a system font automatically.

C_BG_TINT      = (12, 13, 16, 150)
C_BORDER_HI    = (255, 255, 255, 40)
C_TEXT_PRIMARY = (245, 246, 248, 255)
C_TEXT_DIM     = (158, 163, 172, 255)
C_TEXT_FAINT   = (110, 114, 122, 255)
C_CYAN         = (56, 224, 224)
C_VIOLET       = (139, 92, 246)
C_WARN         = (251, 146, 60, 255)
C_RING_TRACK   = (255, 255, 255, 28)
C_BOTTOMBAR    = (8, 9, 11, 210)

SCRIPT_DIR = Path(__file__).resolve().parent
FONT_DIR = SCRIPT_DIR / "fonts"

def _load_font(name, size, fallback_bold=False):
    path = FONT_DIR / f"{name}.ttf"
    if path.exists():
        return ImageFont.truetype(str(path), size)
    for sysname in (["arialbd.ttf", "segoeuib.ttf"] if fallback_bold else ["arial.ttf", "segoeui.ttf"]):
        try:
            return ImageFont.truetype(sysname, size)
        except Exception:
            continue
    return ImageFont.load_default()

F_LABEL     = _load_font("Poppins-Medium", 13)
F_BODY      = _load_font("Poppins-SemiBold", 21)
F_SMALL     = _load_font("Poppins-Regular", 13)
F_SMALL_MED = _load_font("Poppins-Medium", 13)
F_LETTER    = _load_font("Poppins-Bold", 78, fallback_bold=True)
F_CONF      = _load_font("Poppins-Medium", 14)
F_HINT      = _load_font("Poppins-Regular", 12)
F_HISTHEAD  = _load_font("Poppins-SemiBold", 16)

def tracked_text(draw, xy, txt, font, fill, tracking=2):
    x, y = xy
    for ch in txt:
        draw.text((x, y), ch, font=font, fill=fill)
        x += draw.textlength(ch, font=font) + tracking
    return x

def text_w_tracked(draw, txt, font, tracking=2):
    if not txt:
        return 0
    return sum(draw.textlength(ch, font=font) + tracking for ch in txt) - tracking

def text_w(draw, txt, font):
    bbox = draw.textbbox((0, 0), txt, font=font)
    return bbox[2] - bbox[0]

def lerp_color(c1, c2, t):
    return tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(3))

def apply_vignette(canvas_rgba, strength=0.45):
    w, h = canvas_rgba.size
    y, x = np.ogrid[:h, :w]
    cx, cy = w / 2, h / 2
    dist = np.sqrt(((x - cx) / (w / 2)) ** 2 + ((y - cy) / (h / 2)) ** 2)
    dist = np.clip(dist, 0, 1.4)
    vig = np.clip((dist ** 2) * strength, 0, 0.85)
    alpha = (vig * 255).astype(np.uint8)
    black = Image.new("RGBA", canvas_rgba.size, (0, 0, 0, 255))
    black.putalpha(Image.fromarray(alpha, mode="L"))
    return Image.alpha_composite(canvas_rgba, black)

def draw_soft_shadow(overlay_draw, box, radius, steps=8, base_alpha=55, grow=3, offset=(0, 7)):
    x1, y1, x2, y2 = box
    ox, oy = offset
    for i in range(steps, 0, -1):
        a = int(base_alpha * (i / steps) * 0.5)
        g = grow * i
        overlay_draw.rounded_rectangle(
            [x1 - g + ox, y1 - g + oy, x2 + g + ox, y2 + g + oy],
            radius=radius + g, fill=(0, 0, 0, a),
        )

def paste_glass(canvas, box, radius=18, blur=22, tint=C_BG_TINT):
    x1, y1, x2, y2 = [int(round(v)) for v in box]
    x1c, y1c = max(x1, 0), max(y1, 0)
    x2c, y2c = min(x2, canvas.width), min(y2, canvas.height)
    if x2c <= x1c or y2c <= y1c:
        return
    region = canvas.crop((x1c, y1c, x2c, y2c)).convert("RGB").filter(ImageFilter.GaussianBlur(blur))
    tint_layer = Image.new("RGBA", region.size, tint)
    region_rgba = Image.alpha_composite(region.convert("RGBA"), tint_layer)
    mask = Image.new("L", region.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, region.size[0] - 1, region.size[1] - 1], radius=radius, fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(1))
    canvas.paste(region_rgba, (x1c, y1c), mask)

def glass_border(draw, box, radius=18, col=C_BORDER_HI, width=1):
    draw.rounded_rectangle(box, radius=radius, outline=col, width=width)

def draw_gradient_ring(canvas, cx, cy, radius, thickness, frac, c_start, c_end, glow=True):
    size = (radius + thickness + (40 if glow else 4)) * 2
    ring_layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    rd = ImageDraw.Draw(ring_layer)
    ccx, ccy = size / 2, size / 2
    bbox = [ccx - radius, ccy - radius, ccx + radius, ccy + radius]
    rd.arc(bbox, start=0, end=360, fill=C_RING_TRACK, width=thickness)

    if frac > 0:
        total_deg = 360 * min(frac, 1.0)
        steps = max(int(total_deg), 1)
        for i in range(steps):
            a0 = -90 + i
            a1 = a0 + 1.2
            t = i / max(total_deg, 1)
            col = lerp_color(c_start, c_end, t) + (255,)
            rd.arc(bbox, start=a0, end=a1, fill=col, width=thickness)
        if glow:
            glow_layer = ring_layer.filter(ImageFilter.GaussianBlur(9))
            arr = np.array(glow_layer)
            arr[..., 3] = (arr[..., 3] * 0.55).astype(np.uint8)
            canvas.alpha_composite(Image.fromarray(arr), (int(cx - size / 2), int(cy - size / 2)))

    canvas.alpha_composite(ring_layer, (int(cx - size / 2), int(cy - size / 2)))

def render_ui(frame_bgr, *, word_buffer, current_letter, current_conf, hands_present,
              stable_count, word_history, last_spoken, history_mode, history_index):
    h, w = frame_bgr.shape[:2]
    rgb = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2RGB)
    canvas = Image.fromarray(rgb).convert("RGBA")
    canvas = apply_vignette(canvas, strength=0.45)

    shadow_overlay = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    sdraw = ImageDraw.Draw(shadow_overlay)

    margin = 20
    display_buf = "".join(word_buffer) if word_buffer else "(empty)"
    tmp_draw = ImageDraw.Draw(Image.new("RGBA", (10, 10)))
    label_w_px = text_w_tracked(tmp_draw, "SPELLING", F_LABEL, 2)
    body_w_px = text_w(tmp_draw, display_buf, F_BODY)
    sp_w = min(max(max(label_w_px, body_w_px) + 44, 160), w - 280)
    sp_h = 74
    sp_box = [margin, margin, margin + sp_w, margin + sp_h]

    show_recent = bool(word_history) and not history_mode
    if show_recent:
        recent = list(reversed(word_history[-3:]))
        rp_w = 230
        rp_h = 44 + len(recent) * 25
        rp_box = [w - margin - rp_w, margin, w - margin, margin + rp_h]

    draw_soft_shadow(sdraw, sp_box, radius=20)
    if show_recent:
        draw_soft_shadow(sdraw, rp_box, radius=20)
    canvas = Image.alpha_composite(canvas, shadow_overlay)

    paste_glass(canvas, sp_box, radius=20, blur=24)
    if show_recent:
        paste_glass(canvas, rp_box, radius=20, blur=24)

    cx, cy = w // 2, h // 2 - 6
    radius = 70
    thickness = 7

    overlay = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    glass_border(draw, sp_box, radius=20)
    tracked_text(draw, (sp_box[0] + 18, sp_box[1] + 13), "SPELLING", F_LABEL, C_TEXT_DIM, tracking=2)
    body_color = C_TEXT_PRIMARY if word_buffer else C_TEXT_FAINT
    draw.text((sp_box[0] + 18, sp_box[1] + 33), display_buf, font=F_BODY, fill=body_color)
    draw.ellipse([sp_box[0] + sp_w - 20, sp_box[1] + 16, sp_box[0] + sp_w - 12, sp_box[1] + 24],
                 fill=(*C_CYAN, 255) if word_buffer else (*C_TEXT_FAINT[:3], 180))

    if show_recent:
        glass_border(draw, rp_box, radius=20)
        tracked_text(draw, (rp_box[0] + 18, rp_box[1] + 15), "RECENT", F_LABEL, C_TEXT_DIM, tracking=2)
        for i, item in enumerate(recent):
            ty = rp_box[1] + 44 + i * 25
            col = C_TEXT_PRIMARY if i == 0 else C_TEXT_DIM if i == 1 else C_TEXT_FAINT
            draw.text((rp_box[0] + 18, ty), item, font=F_SMALL, fill=col)

    if hands_present:
        if current_conf > MIN_CONFIDENCE:
            c_start, c_end = C_CYAN, C_VIOLET
            letter_col = C_TEXT_PRIMARY
            letter_disp = current_letter
        else:
            c_start, c_end = (251, 146, 60), (250, 100, 60)
            letter_col = C_WARN
            letter_disp = "?"

        frac = min(stable_count / STABLE_FRAMES, 1.0) if current_conf > MIN_CONFIDENCE else 0.08
        draw_gradient_ring(canvas, cx, cy, radius, thickness, frac, c_start, c_end, glow=True)

        lb = draw.textbbox((0, 0), letter_disp, font=F_LETTER)
        lw, lh = lb[2] - lb[0], lb[3] - lb[1]
        draw.text((cx - lw / 2 - lb[0], cy - lh / 2 - lb[1]), letter_disp, font=F_LETTER, fill=letter_col)

        conf_txt = f"{current_conf * 100:.0f}% CONFIDENCE"
        cw = text_w_tracked(draw, conf_txt, F_CONF, 1.5)
        chip_w, chip_h = cw + 26, 28
        chip_x1 = cx - chip_w / 2
        chip_y1 = cy + radius + 26
        chip_box = [chip_x1, chip_y1, chip_x1 + chip_w, chip_y1 + chip_h]
        draw.rounded_rectangle(chip_box, radius=14, fill=(255, 255, 255, 18), outline=(255, 255, 255, 35), width=1)
        tracked_text(draw, (chip_x1 + 13, chip_y1 + 7), conf_txt, F_CONF,
                     (*c_start, 255) if current_conf > MIN_CONFIDENCE else C_WARN, tracking=1.5)
    else:
        msg = "SHOW YOUR HAND"
        mw = text_w_tracked(draw, msg, F_BODY, 2)
        mb = draw.textbbox((0, 0), "Hg", font=F_BODY)
        mh = mb[3] - mb[1]
        pad_x, pad_y = 34, 20
        box = [cx - mw / 2 - pad_x, cy - mh / 2 - pad_y, cx + mw / 2 + pad_x, cy + mh / 2 + pad_y]
        draw_soft_shadow(draw, box, radius=22, steps=6)
        paste_glass(canvas, box, radius=22, blur=20)
        glass_border(draw, box, radius=22, col=(255, 170, 90, 50))
        tracked_text(draw, (cx - mw / 2, cy - mh / 2 - mb[1] - 2), msg, F_BODY, C_WARN, tracking=2)
        if word_buffer:
            buf_disp = "".join(word_buffer)
            bw = text_w(draw, buf_disp, F_SMALL)
            draw.text((cx - bw / 2, cy + mh / 2 + pad_y + 16), buf_disp, font=F_SMALL, fill=(*C_CYAN, 255))

    if last_spoken:
        ls_txt = "LAST SPOKEN"
        ls_w = text_w_tracked(draw, ls_txt, F_LABEL, 2)
        word_w = text_w(draw, last_spoken, F_SMALL_MED)
        chip_w, chip_h = max(ls_w, word_w) + 30, 46
        cx2, cy2 = w // 2, h - 100
        box = [cx2 - chip_w / 2, cy2 - chip_h / 2, cx2 + chip_w / 2, cy2 + chip_h / 2]
        draw_soft_shadow(draw, box, radius=15, steps=5)
        paste_glass(canvas, box, radius=15, blur=18)
        glass_border(draw, box, radius=15)
        tracked_text(draw, (cx2 - ls_w / 2, cy2 - chip_h / 2 + 6), ls_txt, F_LABEL, C_TEXT_FAINT, tracking=2)
        draw.text((cx2 - word_w / 2, cy2 - chip_h / 2 + 21), last_spoken, font=F_SMALL_MED, fill=(*C_CYAN, 255))

    if history_mode and word_history:
        panel_h = min(len(word_history), MAX_HISTORY) * 36 + 68
        panel_w2 = 400
        px = (w - panel_w2) // 2
        py = max(90, (h - panel_h - 90) // 2)
        hbox = [px, py, px + panel_w2, py + panel_h]
        draw_soft_shadow(draw, hbox, radius=22, steps=8)
        paste_glass(canvas, hbox, radius=22, blur=26, tint=(10, 11, 14, 175))
        glass_border(draw, hbox, radius=22)
        tracked_text(draw, (px + 22, py + 20), "HISTORY", F_HISTHEAD, C_TEXT_PRIMARY, tracking=1.5)
        draw.line([px + 22, py + 50, px + panel_w2 - 22, py + 50], fill=(255, 255, 255, 30), width=1)
        for i, item in enumerate(reversed(word_history)):
            y = py + 62 + i * 36
            idx = len(word_history) - 1 - i
            if history_index == idx:
                sel_box = [px + 14, y - 7, px + panel_w2 - 14, y + 25]
                draw.rounded_rectangle(sel_box, radius=12, fill=(56, 224, 224, 35), outline=(56, 224, 224, 90), width=1)
                draw.text((px + 28, y), item, font=F_SMALL_MED, fill=C_TEXT_PRIMARY)
                hint = "ENTER  \u2022  SPEAK"
                hw = text_w_tracked(draw, hint, F_HINT, 1)
                tracked_text(draw, (px + panel_w2 - hw - 26, y + 3), hint, F_HINT, (*C_CYAN, 220), tracking=1)
            else:
                draw.text((px + 28, y), item, font=F_SMALL, fill=C_TEXT_DIM)

    bar_h = 34
    draw.rectangle([0, h - bar_h, w, h], fill=C_BOTTOMBAR)
    draw.line([0, h - bar_h, w, h - bar_h], fill=(255, 255, 255, 20), width=1)
    keys = [("Q", "Quit"), ("H", "History"), ("W/S", "Navigate"), ("C", "Clear"),
            ("Bksp", "Delete"), ("/", "Speak"), ("R", "Repeat")]
    kx = 16
    for k, label in keys:
        kw = text_w(draw, k, F_SMALL_MED)
        draw.rounded_rectangle([kx, h - bar_h + 7, kx + kw + 14, h - 7], radius=5, fill=(255, 255, 255, 22))
        draw.text((kx + 7, h - bar_h + 9), k, font=F_SMALL_MED, fill=C_TEXT_PRIMARY)
        kx += kw + 22
        draw.text((kx, h - bar_h + 9), label, font=F_HINT, fill=C_TEXT_FAINT)
        kx += text_w(draw, label, F_HINT) + 22

    rec_r = 4
    rec_x, rec_y = w - 16 - rec_r * 2, h - bar_h - 20
    draw.ellipse([rec_x, rec_y, rec_x + rec_r * 2, rec_y + rec_r * 2], fill=(255, 70, 70, 255))
    rec_txt = "LIVE"
    rtw = text_w_tracked(draw, rec_txt, F_HINT, 2)
    tracked_text(draw, (rec_x - rtw - 8, rec_y - 4), rec_txt, F_HINT, (255, 120, 120, 230), tracking=2)

    composited = Image.alpha_composite(canvas, overlay).convert("RGB")
    return cv2.cvtColor(np.array(composited), cv2.COLOR_RGB2BGR)

# ============================================================
# ------------------- END UI THEME LAYER ----------------------
# ============================================================

def speak_async(word):
    def _speak():
        try:
            e = pyttsx3.init()
            e.setProperty("rate", 115)
            e.setProperty("volume", 1.0)
            voices = e.getProperty("voices")
            chosen = None
            for v in voices:
                name = v.name.lower()
                if "zira" in name:
                    chosen = v
                    break
                elif "david" in name and chosen is None:
                    chosen = v
            if chosen:
                e.setProperty("voice", chosen.id)
            e.say(word)
            e.runAndWait()
        except:
            pass
    threading.Thread(target=_speak, daemon=True).start()

def is_open_palm(lms):
    tip_indices = [4, 8, 12, 16, 20]
    pip_indices = [3, 6, 10, 14, 18]
    extended = 0
    for tip_idx, pip_idx in zip(tip_indices, pip_indices):
        tip = lms[tip_idx]
        pip = lms[pip_idx]
        dist = np.sqrt((tip.x - pip.x)**2 + (tip.y - pip.y)**2)
        if dist > 0.05:
            extended += 1
    if extended < 4:
        return False
    spread_mr = np.sqrt((lms[12].x - lms[16].x)**2 + (lms[12].y - lms[16].y)**2)
    spread_rp = np.sqrt((lms[16].x - lms[20].x)**2 + (lms[16].y - lms[20].y)**2)
    return spread_mr > 0.025 and spread_rp > 0.025

def is_fist(lms):
    wrist = lms[0]
    curled = 0
    for tip_idx in [8, 12, 16, 20]:
        tip = lms[tip_idx]
        dist = np.sqrt((tip.x - wrist.x)**2 + (tip.y - wrist.y)**2)
        if dist < 0.12:
            curled += 1
    return curled >= 3

def add_to_history(word):
    global word_history, history_index
    if not word:
        return
    if not word_history or word_history[-1] != word:
        word_history.append(word)
        if len(word_history) > MAX_HISTORY:
            word_history.pop(0)
    history_index = -1

def commit_letter(letter):
    global word_buffer, last_committed, stable_count, last_spoken
    if not word_buffer:
        last_spoken = ""
    word_buffer.append(letter)
    last_committed = letter
    stable_count = 0

def speak_buffer():
    global word_buffer, last_spoken, last_committed
    if not word_buffer:
        return
    word = "".join(word_buffer).replace("_", " ")
    speak_async(word)
    last_spoken = word
    add_to_history(word)
    word_buffer.clear()
    last_committed = ""

def add_space():
    global word_buffer, last_committed, stable_count
    if word_buffer and word_buffer[-1] != "_":
        word_buffer.append("_")
        last_committed = ""
        stable_count = 0

print("=== SignVoice ===")
print("K=Letter Mode  L=Word Mode  Q=Quit")
print("Q=quit  H=history  W/S=nav  C=clear  Bksp=del  /=speak  R=repeat")

print("=== SignVoice ===")
print("K=Letter Mode  L=Word Mode  Q=Quit")
print("Q=quit  H=history  W/S=nav  C=clear  Bksp=del  /=speak  R=repeat")

menu_shown = True
while True:
    ret, frame = cap.read()
    if not ret:
        break

    frame = cv2.flip(frame, 1)
    h, w = frame.shape[:2]
    rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
    timestamp_ms = int(time.time() * 1000)
    result = detector.detect_for_video(mp_image, timestamp_ms)
    hands = result.hand_landmarks or []

    if hands:
        colors = [(0, 255, 0), (255, 0, 0)]
        for idx, lms in enumerate(hands[:NUM_HANDS]):
            color = colors[idx % 2]
            pts = [(int(lm.x * w), int(lm.y * h)) for lm in lms]
            for p in pts:
                cv2.circle(frame, p, 5, color, -1)
            for s, e in HAND_CONNECTIONS:
                if s < len(pts) and e < len(pts):
                    cv2.line(frame, pts[s], pts[e], color, 2)

        row = np.zeros(ROW_LENGTH, dtype=np.float32)
        for i, hand_lms in enumerate(hands[:NUM_HANDS]):
            for j, lm in enumerate(hand_lms):
                offset = i * FEATS_PER_HAND + j * NUM_COORDS
                row[offset] = lm.x
                row[offset + 1] = lm.y
                row[offset + 2] = lm.z

        wx, wy, wz = row[0], row[1], row[2]
        for j in range(NUM_LANDMARKS):
            idx = j * NUM_COORDS
            row[idx] -= wx
            row[idx + 1] -= wy
            row[idx + 2] -= wz
        max_abs = np.max(np.abs(row))
        if max_abs > 0:
            row /= max_abs

        probs = clf.predict_proba([row])[0]
        top_idx = np.argmax(probs)
        current_letter = clf.classes_[top_idx]
        current_conf = probs[top_idx]

        motion = 0.0
        if prev_row is not None:
            motion = float(np.mean(np.abs(row - prev_row)))
            if motion > MOTION_THRESHOLD:
                stable_count = 0
        prev_row = row.copy()

        if motion <= MOTION_THRESHOLD and current_letter == prev_prediction and current_conf > MIN_CONFIDENCE:
            stable_count += 1
            if stable_count >= STABLE_FRAMES and current_letter != last_committed:
                commit_letter(current_letter)
        elif current_letter != prev_prediction:
            stable_count = 0
            last_committed = ""
        elif motion > MOTION_THRESHOLD:
            stable_count = 0

        prev_prediction = current_letter

        if mode == "letter":
            both_open = len(hands) >= 2 and all(is_open_palm(lms) for lms in hands[:2])
            both_fist = len(hands) >= 2 and all(is_fist(lms) for lms in hands[:2])

            space_trig = False
            speak_trig = False

            if both_fist and not both_open:
                trigger_count += 1
                if trigger_count >= SPACE_FRAMES:
                    space_trig = True
                    trigger_count = 0
            elif both_open:
                trigger_count += 1
                if trigger_count >= DONE_FRAMES and word_buffer:
                    speak_trig = True
                    trigger_count = 0
            else:
                trigger_count = 0

            if space_trig:
                add_space()
            if speak_trig:
                speak_buffer()

        elif mode == "word":
            # Mode 2: LSTM word gesture recognition
            buffer.append(row)
            if len(buffer) > FIXED_LEN:
                buffer.pop(0)
            frame_count += 1

            if frame_count % PREDICT_EVERY == 0:
                window = np.zeros((FIXED_LEN, ROW_LENGTH), dtype=np.float32)
                start = FIXED_LEN - len(buffer)
                window[start:] = np.array(buffer)
                inp = window.reshape(1, FIXED_LEN, ROW_LENGTH)
                probs = model.predict(inp, verbose=0)[0]
                top_idx = np.argmax(probs)
                predicted_word = class_names[top_idx]
                confidence = probs[top_idx]

                if predicted_word == 'nothing' or confidence <= 0.85:
                    last_spoken = ''
                else:
                    speak_async(predicted_word)
                    last_spoken = predicted_word
                    add_to_history(predicted_word)

        else:
            probs = clf.predict_proba([row])[0]
            top_idx = np.argmax(probs)
            current_letter = clf.classes_[top_idx]
            current_conf = probs[top_idx]

    frame = render_ui(
        frame,
        word_buffer=word_buffer,
        current_letter=current_letter,
        current_conf=current_conf,
        hands_present=bool(hands),
        stable_count=stable_count,
        word_history=word_history,
        last_spoken=last_spoken,
        history_mode=history_mode,
        history_index=history_index,
    )

    cv2.imshow("SignVoice", frame)
    key = cv2.waitKey(1)
    if key != -1:
        k = key & 0xFF
        if k == ord("q"):
            break
        elif k == 8:
            if history_mode:
                history_mode = False
                mode = "letter"
                history_index = -1
            elif word_buffer:
                word_buffer.pop()
                if word_buffer:
                    last_committed = word_buffer[-1] if word_buffer[-1] != "_" else ""
                else:
                    last_committed = ""
        elif k == ord("h"):
            history_mode = not history_mode
            if history_mode:
                history_index = max(len(word_history) - 1, 0) if word_history else -1
            else:
                history_index = -1
        elif k == ord("c") and word_buffer and not history_mode:
            word_buffer.clear()
            last_committed = ""
        elif k == ord(" "):
            if not history_mode:
                add_space()
        elif k == 13:
            if history_mode and history_index >= 0:
                speak_async(word_history[history_index])
        elif k == ord("r"):
            if not history_mode and last_spoken:
                speak_async(last_spoken)
        elif k == ord("w") and word_history:
            if history_mode:
                history_index = min(history_index + 1, len(word_history) - 1)
        elif k == ord("s"):
            if history_mode and word_history:
                history_index = max(history_index - 1, 0)
            elif word_buffer:
                speak_buffer()
        elif k == ord("/"):
            if word_buffer and not history_mode:
                speak_buffer()
        elif k == ord("k"):
            mode = "letter"
            buffer = []
            frame_count = 0
        elif k == ord("l"):
            mode = "word"
            buffer = []
            frame_count = 0
        elif k == ord("]") and word_history:
            if history_mode:
                history_index = min(history_index + 1, len(word_history) - 1)
        elif k == ord("[") and word_history:
            if history_mode:
                history_index = max(history_index - 1, 0)
        elif key in (2424832, 2490368) and history_mode and word_history:
            history_index = min(history_index + 1, len(word_history) - 1)
        elif key in (2555904, 2621440) and history_mode and word_history:
            history_index = max(history_index - 1, 0)

cap.release()
detector.close()
cv2.destroyAllWindows()
print("Done.")
