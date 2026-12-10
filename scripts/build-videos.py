#!/usr/bin/env python3
"""
Сборка 6 коротких кинематографичных видео-ориентиров (1280x720, 25fps, H.264, faststart)
из единой серии фотографий в assets/images/ + тёплый атмосферный эмбиент-звук.

Каждое видео состоит из 3 сменяющихся планов (5–8 сек) с плавным движением камеры,
мягкими перетеканиями и аккуратными титрами (чтобы видео читалось даже без звука на кухне).
"""
import os
import subprocess
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMG_DIR = os.path.join(ROOT, "assets", "images")
OUT_DIR = os.path.join(ROOT, "assets", "video")
FONT_SERIF = "/System/Library/Fonts/Supplemental/Georgia.ttf"
FONT_SANS = "/System/Library/Fonts/Supplemental/Arial.ttf"

FPS = 25
XFADE = 0.75

# Описание 6 роликов: 1 вводное + 4 ориентира по дням (1, 3, 5, 7) + 1 для Анти-паники
VIDEOS = [
    {
        "name": "intro",
        "tag": "ВВОДНОЕ · БОНВИВАН · СВОЯ ЗАКВАСКА",
        "clips": [
            {
                "img": "hero-kitchen.jpg",
                "dur": 7.0,
                "motion": "zoom_in_right",
                "caption": "Без пафоса и страха: только мука, вода\nи 5 минут спокойной заботы в день.",
            },
            {
                "img": "day1-pour.jpg",
                "dur": 6.5,
                "motion": "pan_left",
                "caption": "Точные граммы, температура кухни и живой ритм —\nшаг за шагом на протяжении недели.",
            },
            {
                "img": "day5-awakening.jpg",
                "dur": 6.0,
                "motion": "zoom_in_center",
                "caption": "Я заранее предупрежу про тихий 4-й день\nи покажу, как выглядят настоящие пузырьки.",
            },
            {
                "img": "day7-peak-dome.jpg",
                "dur": 6.5,
                "motion": "zoom_out_center",
                "caption": "К седьмому дню у тебя на столе —\nсильная, пышная закваска для первого хлеба.",
            },
        ],
    },
    {
        "name": "day1",
        "tag": "ЭТАП 1 · РЖАНОЙ СТАРТ И ГУСТОТА",
        "clips": [
            {
                "img": "day1-pour.jpg",
                "dur": 7.0,
                "motion": "zoom_in_center",
                "caption": "Стартуем на сильной ржаной муке и тёплой воде.\nВесы — лучший друг спокойного начала.",
            },
            {
                "img": "day1-paste.jpg",
                "dur": 8.0,
                "motion": "zoom_in_center",
                "caption": "Консистенция: густая вязкая каша или сметана.\nЕсли жидко — просто чуть уменьши воду.",
            },
            {
                "img": "hero-kitchen.jpg",
                "dur": 7.0,
                "motion": "zoom_out_right",
                "caption": "Очисти стенки, натяни резинку по уровню\nи поставь банку в тепло 26–30 °C.",
            },
        ],
    },
    {
        "name": "day3",
        "tag": "ЭТАП 2–3 · БУРНЫЙ СТАРТ И ЗАМИРАНИЕ",
        "clips": [
            {
                "img": "day3-false-rise.jpg",
                "dur": 8.0,
                "motion": "zoom_in_right",
                "caption": "Видишь бурный подъём и крупные хаотичные пузыри?\nЭто первый импульс — печь пока рано.",
            },
            {
                "img": "day3-false-rise.jpg",
                "dur": 8.0,
                "motion": "pan_up_macro",
                "caption": "Когда снижаешь ржаную, банка может замереть —\nвнутри идёт смена микрофлоры, это нормально.",
            },
            {
                "img": "hero-kitchen.jpg",
                "dur": 7.0,
                "motion": "zoom_out_center",
                "caption": "Главный секрет: если закваска встала,\nпросто верни больше ржаной муки на 1–2 раза.",
            },
        ],
    },
    {
        "name": "day5",
        "tag": "ЭТАП 4–5 · НАСТОЯЩЕЕ ПРОБУЖДЕНИЕ",
        "clips": [
            {
                "img": "day5-awakening.jpg",
                "dur": 7.5,
                "motion": "zoom_in_center",
                "caption": "Замирание позади! Пузырьки стали мельче,\nровнее и похожи на мягкую газировку.",
            },
            {
                "img": "day7-web-macro.jpg",
                "dur": 7.5,
                "motion": "pan_left",
                "caption": "Запах сменился на приятный йогуртовый —\nзначит, дикие дрожжи полностью проснулись.",
            },
            {
                "img": "day5-awakening.jpg",
                "dur": 7.0,
                "motion": "zoom_out_center",
                "caption": "Переходим на 1:2:2 и плавно убираем ржаную\nмаленькими шагами — без стресса для банки.",
            },
        ],
    },
    {
        "name": "day7",
        "tag": "ЭТАП 6–7 · ЭКЗАМЕН И ИДЕАЛЬНЫЙ ПИК",
        "clips": [
            {
                "img": "day7-peak-dome.jpg",
                "dur": 8.5,
                "motion": "zoom_in_center",
                "caption": "Вот он, пик за 5–6 часов: рост в 2–3 раза\nи упругий округлый купол сверху.",
            },
            {
                "img": "day7-web-macro.jpg",
                "dur": 8.5,
                "motion": "zoom_in_center",
                "caption": "Внутри — тонкое кружево и воздушный мусс.\nПахнет мягко, сладко-кисломолочно.",
            },
            {
                "img": "lesson2-bread.jpg",
                "dur": 8.0,
                "motion": "zoom_out_center",
                "caption": "Поздравляю! Закваска сдала экзамен.\nПора печь твой первый хрустящий тартин.",
            },
        ],
    },
    {
        "name": "panic-hooch",
        "tag": "АНТИ-ПАНИКА · ЖИДКОСТЬ СВЕРХУ",
        "clips": [
            {
                "img": "panic-hooch.jpg",
                "dur": 8.0,
                "motion": "zoom_in_center",
                "caption": "Серая или янтарная водичка сверху?\nСтоп, не выбрасывай — она просто проголодалась.",
            },
            {
                "img": "panic-hooch.jpg",
                "dur": 7.5,
                "motion": "pan_up_macro",
                "caption": "Это спиртовая водичка (хуч). Слей её ложкой\nи возьми 20–30 г густой массы из середины.",
            },
            {
                "img": "day1-paste.jpg",
                "dur": 7.0,
                "motion": "zoom_out_center",
                "caption": "Покорми свежей мукой с водой (1:2:2) —\nчерез 1–2 кормления банка снова в строю.",
            },
        ],
    },
]


def motion_expr(motion: str, frames: int):
    """Возвращает (z, x, y) выражения для бархатного zoompan на 2560x1440 -> 1280x720."""
    f = max(frames, 1)
    if motion == "zoom_in_center":
        return (
            f"1+0.10*on/{f}",
            "iw/2-(iw/zoom/2)",
            "ih/2-(ih/zoom/2)",
        )
    if motion == "zoom_out_center":
        return (
            f"1.10-0.10*on/{f}",
            "iw/2-(iw/zoom/2)",
            "ih/2-(ih/zoom/2)",
        )
    if motion == "zoom_in_right":
        return (
            f"1+0.11*on/{f}",
            f"iw*0.56-(iw/zoom/2)",
            "ih*0.50-(ih/zoom/2)",
        )
    if motion == "zoom_out_right":
        return (
            f"1.10-0.10*on/{f}",
            f"iw*0.55-(iw/zoom/2)",
            "ih*0.50-(ih/zoom/2)",
        )
    if motion == "pan_left":
        return (
            "1.10",
            f"(iw-iw/zoom)*(0.75-0.50*on/{f})",
            "ih/2-(ih/zoom/2)",
        )
    if motion == "pan_up_macro":
        return (
            f"1.18+0.06*on/{f}",
            "iw*0.52-(iw/zoom/2)",
            f"(ih-ih/zoom)*(0.62-0.28*on/{f})",
        )
    return ("1.04", "iw/2-(iw/zoom/2)", "ih/2-(ih/zoom/2)")


def render_clip(clip: dict, tag: str, out_path: str, tmpdir: str, idx: int):
    img_path = os.path.join(IMG_DIR, clip["img"])
    frames = int(round(clip["dur"] * FPS))
    z, x, y = motion_expr(clip["motion"], frames)

    cap_file = os.path.join(tmpdir, f"cap_{idx}.txt")
    tag_file = os.path.join(tmpdir, f"tag_{idx}.txt")
    with open(cap_file, "w", encoding="utf-8") as f:
        f.write(clip["caption"])
    with open(tag_file, "w", encoding="utf-8") as f:
        f.write(tag)

    # Тёплая кинематографичная плашка внизу + нежный верхний бейдж
    vf = (
        f"scale=2560:1440:force_original_aspect_ratio=increase,"
        f"crop=2560:1440,"
        f"zoompan=z='{z}':x='{x}':y='{y}':d={frames}:s=1280x720:fps={FPS},"
        f"eq=contrast=1.02:saturation=1.03:brightness=0.0,"
        # Мягкая тёмная нижняя полоса для читаемости титров
        f"drawbox=x=0:y=560:w=1280:h=160:color=0x1C140E@0.58:t=fill,"
        # Верхний бейдж дня
        f"drawbox=x=38:y=32:w=470:h=38:color=0x1C140E@0.52:t=fill,"
        f"drawtext=fontfile='{FONT_SANS}':textfile='{tag_file}':"
        f"fontcolor=0xF5EBDC@0.92:fontsize=16:x=54:y=43,"
        # Основной титр внизу
        f"drawtext=fontfile='{FONT_SERIF}':textfile='{cap_file}':"
        f"fontcolor=0xFFFBF2:fontsize=28:line_spacing=10:"
        f"x=(w-text_w)/2:y=598:"
        f"alpha='if(lt(t,0.5),t/0.5,if(gt(t,{clip['dur']-0.5}),({clip['dur']}-t)/0.5,1))',"
        f"format=yuv420p"
    )

    cmd = [
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        "-loop", "1", "-i", img_path,
        "-t", f"{clip['dur']:.2f}",
        "-vf", vf,
        "-c:v", "libx264", "-preset", "fast", "-crf", "20",
        "-pix_fmt", "yuv420p",
        out_path,
    ]
    subprocess.run(cmd, check=True)


def build_video(spec: dict):
    out_file = os.path.join(OUT_DIR, f"{spec['name']}.mp4")
    with tempfile.TemporaryDirectory() as tmpdir:
        clip_files = []
        for idx, clip in enumerate(spec["clips"]):
            clip_path = os.path.join(tmpdir, f"clip_{idx}.mp4")
            render_clip(clip, spec["tag"], clip_path, tmpdir, idx)
            clip_files.append(clip_path)

        # Склейка клипов через xfade + мягкий тёплый кухонный эмбиент
        inputs = []
        for cf in clip_files:
            inputs.extend(["-i", cf])

        total_dur = sum(c["dur"] for c in spec["clips"]) - XFADE * (len(spec["clips"]) - 1)

        filter_parts = []
        prev_label = "0:v"
        offset = spec["clips"][0]["dur"] - XFADE
        for i in range(1, len(clip_files)):
            next_label = f"v{i}"
            filter_parts.append(
                f"[{prev_label}][{i}:v]xfade=transition=fade:duration={XFADE}:offset={offset:.2f}[{next_label}]"
            )
            prev_label = next_label
            offset += spec["clips"][i]["dur"] - XFADE

        # Синтезируем очень мягкий тёплый акустический эмбиент (два мягких тёплых тона + лёгкое шуршание)
        audio_filter = (
            f"anoisesrc=color=brown:amplitude=0.014:d={total_dur:.2f},"
            f"lowpass=f=650,highpass=f=110[noise];"
            f"sine=frequency=196:duration={total_dur:.2f},volume=0.018[s1];"
            f"sine=frequency=293.66:duration={total_dur:.2f},volume=0.012[s2];"
            f"sine=frequency=246.94:duration={total_dur:.2f},volume=0.010[s3];"
            f"[noise][s1][s2][s3]amix=inputs=4:normalize=0,"
            f"afade=t=in:st=0:d=1.2,afade=t=out:st={max(total_dur-1.4,0):.2f}:d=1.4,"
            f"volume=0.85[aout]"
        )

        full_filter = ";".join(filter_parts) + ";" + audio_filter

        cmd = [
            "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
            *inputs,
            "-filter_complex", full_filter,
            "-map", f"[{prev_label}]",
            "-map", "[aout]",
            "-c:v", "libx264", "-profile:v", "high", "-level", "4.0",
            "-preset", "medium", "-crf", "24", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "96k", "-ar", "44100",
            "-movflags", "+faststart",
            out_file,
        ]
        subprocess.run(cmd, check=True)
        size_kb = os.path.getsize(out_file) / 1024
        print(f"Built {spec['name']}.mp4 ({total_dur:.1f}s, {size_kb:.0f} KB)")


if __name__ == "__main__":
    os.makedirs(OUT_DIR, exist_ok=True)
    for spec in VIDEOS:
        build_video(spec)
    print("All 6 videos built successfully.")
