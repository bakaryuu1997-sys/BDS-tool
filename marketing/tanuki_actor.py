"""Tanuki actor — chuyển động cho nhân vật タヌキ社長 trong video (23/12).

Trước: Tanuki là ảnh nửa người nhỏ trong vòng tròn góc trái, chỉ đổi miệng + phóng 2,8% → trông đứng yên.
Giờ (chỉ bằng mã, không cần vẽ thêm hình):
- Tách ĐẦU (kèm mũ nhà) khỏi THÂN → đầu nghiêng, gật theo từng âm tiết, ngoái về phía ảnh phòng; thân lắc nhẹ, thở.
- Tanuki to (≈ 600px), đứng ở mép dưới khung hình như MC truyền hình, không còn vòng tròn.
- Mỗi cảnh: nhảy sang vị trí khác (trái ↔ phải) theo đường vòng cung, co giãn khi bật / đáp đất.
- Theo cảm xúc của cảnh: giật mình (nhảy cao + rung), suy nghĩ (nghiêng đầu chậm), khen (nảy 2 lần),
  chỉ (nghiêng người về phía ảnh), chào cuối video (lắc lư vui).
- Vào cảnh đầu: bật lên từ dưới khung hình. Cuối video: vẫy theo nhịp.
"""
from __future__ import annotations

import math
from pathlib import Path

import numpy as np
from PIL import Image

try:
    import cv2  # vá phần thân bị đầu che (để khi đầu nghiêng không lộ lỗ)
except Exception:  # pragma: no cover
    cv2 = None

# Toạ độ trên ảnh gốc rig_*.png (678 × 876): đầu hình elip, cổ ở (318, 596), tay cầm chìa khoá bên phải
SRC_W, SRC_H = 678, 876
HEAD_ELLIPSE = (318, 366, 324, 250)  # cx, cy, rx, ry — trọn chòm lông 2 bên má
HEAD_TOP_Y = 300                      # phía trên đường này (mũ nhà + tai) luôn thuộc đầu
NECK = (318, 596)
PAW_BOX = (520, 470, 678, 770)        # tay + chìa khoá thuộc THÂN (nằm trước má phải)


def _masks(a: np.ndarray):
    """→ (đầu, tay+chìa khoá) dạng bool. Tay + chìa khoá nằm TRƯỚC má phải → tách thành lớp riêng vẽ trên cùng."""
    h, w = a.shape[:2]
    sx, sy = w / SRC_W, h / SRC_H
    cx, cy, rx, ry = HEAD_ELLIPSE
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    ell = ((xx - cx * sx) / (rx * sx)) ** 2 + ((yy - cy * sy) / (ry * sy)) ** 2 <= 1.0
    head = ell | (yy < HEAD_TOP_Y * sy)
    x0, y0, x1, y1 = PAW_BOX
    box = (xx >= x0 * sx) & (yy >= y0 * sy) & (xx <= x1 * sx) & (yy <= y1 * sy)
    r, g, bl, al = (a[:, :, i].astype(np.int16) for i in range(4))
    if cv2 is not None:  # chìa khoá = vàng (sắc ~40–60°), lông má = cam (~20–34°) → tách theo sắc màu
        hsv = cv2.cvtColor(np.ascontiguousarray(a[:, :, :3]), cv2.COLOR_RGB2HSV)
        gold = box & (hsv[:, :, 0] >= 19) & (hsv[:, :, 0] <= 32) & (hsv[:, :, 1] > 90) & (hsv[:, :, 2] > 120)
        gold = cv2.morphologyEx(gold.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)).astype(bool)
    else:
        gold = box & (g > 0.78 * r) & (bl < 0.55 * r) & (r > 150)
    if cv2 is not None:  # nới 4px để lấy cả viền chìa khoá
        gold = cv2.dilate(gold.astype(np.uint8), np.ones((9, 9), np.uint8)).astype(bool)
    paw = box & (al > 0) & (gold | (yy > 590 * sy))  # chìa khoá + bàn tay (phần dưới); má phía sau thuộc ĐẦU
    return head & ~paw, paw


def split_rig(img: Image.Image) -> tuple[Image.Image, Image.Image, Image.Image]:
    """→ (đầu, thân, tay+chìa khoá) RGBA cùng kích thước. Thân đã vá vùng đầu che lên vai / cổ áo."""
    img = img.convert("RGBA")
    a = np.array(img)
    m, pm = _masks(a)
    head = a.copy(); head[~m, 3] = 0
    paw = a.copy(); paw[~pm, 3] = 0
    body = a.copy(); body[m, 3] = 0  # tay giữ nguyên trên thân (lớp tay vẽ đè lên đầu, không xoay → không lệch)
    if cv2 is not None:
        sy = img.height / SRC_H
        hole = np.zeros(m.shape, np.uint8)
        hole[int(520 * sy):, :] = 1
        # chỉ vá trong đường viền vai áo (phần má thò ra ngoài vai phía sau là nền trống → để trong suốt)
        torso = np.zeros(m.shape, np.uint8)
        poly = np.array([(40, 760), (90, 690), (160, 632), (250, 606), (400, 606), (480, 622), (540, 650), (600, 700), (660, 740), (678, 876), (0, 876)], np.float32)
        poly[:, 0] *= img.width / SRC_W; poly[:, 1] *= sy
        cv2.fillPoly(torso, [poly.astype(np.int32)], 1)
        hole = (m & (hole == 1) & (torso == 1) & (a[:, :, 3] > 0)).astype(np.uint8) * 255
        # xoá nét viền má còn sót trên thân (phía trên vai, ngoài vùng tay cầm chìa khoá)
        x0, y0, x1, y1 = PAW_BOX
        yy, xx = np.mgrid[0:m.shape[0], 0:m.shape[1]]
        near_paw = (xx >= x0 * img.width / SRC_W) & (yy >= y0 * sy)
        body[(torso == 0) & ~near_paw & (yy < 700 * sy), 3] = 0
        if hole.any():
            rgb = cv2.cvtColor(a[:, :, :3], cv2.COLOR_RGB2BGR)
            fill = cv2.cvtColor(cv2.inpaint(rgb, hole, 9, cv2.INPAINT_TELEA), cv2.COLOR_BGR2RGB)
            hm = hole > 0
            body[hm, :3] = fill[hm]; body[hm, 3] = 255
    return Image.fromarray(head, "RGBA"), Image.fromarray(body, "RGBA"), Image.fromarray(paw, "RGBA")


def _ease_out_back(x: float, k: float = 1.7) -> float:
    x = min(1.0, max(0.0, x)) - 1.0
    return 1.0 + (k + 1.0) * x ** 3 + k * x ** 2


def _smooth(x: float) -> float:
    x = min(1.0, max(0.0, x))
    return x * x * (3 - 2 * x)


class TanukiActor:
    """Vẽ Tanuki lên khung hình. rig: dict mouth_state → ảnh RGBA gốc (closed/open/wide/blink_*)."""

    def __init__(self, rig: dict, target_h: int = 600, frame_w: int = 1080, frame_h: int = 1920):
        self.W, self.H = frame_w, frame_h
        self.h = target_h
        self.scale = target_h / SRC_H
        self.w = int(SRC_W * self.scale)
        self.heads: dict[str, Image.Image] = {}
        self.body = None
        self.paw = None
        for k, im in rig.items():
            im = im.convert("RGBA")
            if im.size != (SRC_W, SRC_H):
                im = im.resize((SRC_W, SRC_H), Image.Resampling.LANCZOS)
            head, body, paw = split_rig(im)
            self.heads[k] = head.resize((self.w, self.h), Image.Resampling.LANCZOS)
            if self.body is None or k == "closed":
                self.body = body.resize((self.w, self.h), Image.Resampling.LANCZOS)
                self.paw = paw.resize((self.w, self.h), Image.Resampling.LANCZOS)
        self.neck = (NECK[0] * self.scale, NECK[1] * self.scale)
        self.prev_talk = 0.0
        self.nod = 0.0  # gật đầu theo âm tiết (giảm dần)

    # Vị trí đứng theo cảnh: xen kẽ trái / phải để mỗi lần sang cảnh Tanuki nhảy qua
    def spot(self, beat_idx: int, n_beats: int) -> float:
        return self.W * (0.24 if beat_idx % 2 == 0 else 0.76)  # bong bóng lời thoại luôn ở phía đối diện

    def draw(self, frame: Image.Image, *, t: float, bt: float, beat_idx: int, n_beats: int, pose: str,
             mouth: str, talk: float, beat_dur: float) -> dict:
        """Vẽ lên frame (RGB). Trả về {cx, top, side} để đặt bong bóng lời thoại phía đối diện."""
        # ── nhịp gật theo âm tiết: talk tăng vọt → gật xuống
        if talk - self.prev_talk > 0.22:
            self.nod = 1.0
        self.prev_talk = talk
        self.nod *= 0.80

        # ── vị trí: nhảy vòng cung từ chỗ cũ sang chỗ mới trong 0,42 giây đầu cảnh
        x_to = self.spot(beat_idx, n_beats)
        x_from = self.spot(beat_idx - 1, n_beats) if beat_idx > 0 else x_to
        hop_t = 0.42
        p = min(1.0, bt / hop_t)
        cx = x_from + (x_to - x_from) * _smooth(p)
        base_y = self.H + 46  # đứng sau mép dưới khung hình (cắt ngang ngực như MC)
        lift = 0.0
        squash = 1.0
        if beat_idx == 0:
            # vào cảnh: bật lên từ dưới khung
            rise = _ease_out_back(bt / 0.55)
            lift = -(1.0 - rise) * self.h * 0.9  # bắt đầu thấp hơn 90% chiều cao (lift âm = thấp xuống)
        elif x_from != x_to and p < 1.0:
            lift = 64 * math.sin(math.pi * p)  # vòng cung thấp — không đè thanh phụ đề phía trên
            squash = 1.0 + 0.10 * math.sin(math.pi * p)  # giãn dọc khi bay
        # đáp đất: nén 0,16 giây
        land = bt - hop_t
        if beat_idx > 0 and 0 <= land < 0.18:
            squash = 1.0 - 0.12 * math.sin(math.pi * land / 0.18)

        # ── theo cảm xúc
        head_tilt, body_tilt, extra_y, shake_x = 0.0, 0.0, 0.0, 0.0
        if pose == "shock":
            if bt < 0.6:
                extra_y += 48 * math.sin(math.pi * min(1.0, bt / 0.45)) if bt < 0.45 else 0.0
                shake_x = 9 * math.sin(bt * 70) * max(0.0, 1 - bt / 0.6)
            head_tilt += -6 * math.exp(-bt * 3)
        elif pose == "hmm":
            head_tilt += 9 * _smooth(bt / 0.8) + 2 * math.sin(t * 1.6)
            body_tilt += 2.5
        elif pose in ("happy", "approve"):
            for k in (0.55, 0.95):  # nảy 2 lần
                d = bt - k
                if 0 <= d < 0.3:
                    extra_y += 38 * math.sin(math.pi * d / 0.3)
            head_tilt += 4 * math.sin(t * 5.0) * min(1.0, bt)
        elif pose == "point":
            lean = -1 if cx > self.W / 2 else 1  # nghiêng về phía ảnh (giữa màn hình)
            body_tilt += -5 * lean * _smooth(bt / 0.5)
            head_tilt += -7 * lean * _smooth(bt / 0.5)
        elif pose == "wave":
            body_tilt += 6 * math.sin(t * 6.5)
            head_tilt += 5 * math.sin(t * 6.5 + 0.8)
            extra_y += 14 * abs(math.sin(t * 6.5))

        # ── luôn có: thở, lắc nhẹ, nói thì đầu nhún + gật
        breath = 1.0 + 0.018 * math.sin(t * 2 * math.pi / 3.2)
        body_tilt += 1.6 * math.sin(t * 1.9 + beat_idx)
        head_tilt += 2.2 * math.sin(t * 2.6 + 0.6) + 3.0 * talk * math.sin(t * 9.0)
        head_dy = 10 * self.nod + 5 * talk
        # đầu ngoái về phía ảnh phòng (giữa màn hình)
        head_tilt += -2.5 if cx > self.W / 2 else 2.5
        head_tilt = max(-7.0, min(7.0, head_tilt))  # giới hạn để chỗ nối cổ / má sau chìa khoá không lộ

        # ── dựng nhân vật trên canvas riêng rồi dán
        pad = 90
        cw, ch = self.w + pad * 2, self.h + pad * 2
        canvas = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
        canvas.alpha_composite(self.body, (pad, pad))
        head = self.heads.get(mouth) or self.heads["closed"]
        nx, ny = self.neck
        hr = head.rotate(head_tilt, resample=Image.Resampling.BICUBIC, center=(nx, ny), translate=(0, head_dy))
        canvas.alpha_composite(hr, (pad, pad))
        canvas.alpha_composite(self.paw, (pad, pad))  # tay cầm chìa khoá nằm trước má
        # co giãn + nghiêng thân quanh điểm giữa đáy
        sw = int(cw / (squash ** 0.5) * breath ** 0.3)
        sh = int(ch * squash * breath)
        canvas = canvas.resize((max(1, sw), max(1, sh)), Image.Resampling.BILINEAR)
        canvas = canvas.rotate(body_tilt, resample=Image.Resampling.BICUBIC, expand=True,
                               center=(canvas.width / 2, canvas.height - pad))
        x = int(cx - canvas.width / 2 + shake_x)
        y = int(base_y - canvas.height + pad * squash - lift - extra_y)
        frame.paste(canvas, (x, y), canvas)
        top = y + pad
        return {"cx": cx, "top": top, "side": "right" if cx > self.W / 2 else ("left" if cx < self.W / 2 else "center")}
