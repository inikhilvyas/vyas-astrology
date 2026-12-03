#!/usr/bin/env python3
"""
VYAS ASTRA — Complete Books & Jyotish Databank Fine-Tuning Dataset Builder
--------------------------------------------------------------------------
Ingests ALL sources into clean ChatML JSONL (`training/vyas_astro_train.jsonl`):
  1. `books/**/*.md`, `.txt`, `.docx`
  2. `books/**/*.jsonl` (normalized to ChatML `messages`)
  3. `books/**/*.pdf` (native text via PyMuPDF + automatic Tesseract `hin+eng` OCR on scanned pages)
  4. `api/nakshatra_jyotisha_databank_v4.json` (Nakshatras, Padas, KP 249 Sub-Lords, Bhava rules, Remedies)

Resumable cache:
  Extracted PDF text is cached under `books_converted/<relpath>.txt` so re-runs skip already-OCRed PDFs.

Usage:
  python training/build_vyas_astro_dataset.py                  # Full run (all PDFs + OCR + MD + JSONL + Databank)
  python training/build_vyas_astro_dataset.py --skip-ocr       # Fast pass (native PDFs + MD + JSONL + Databank only)
  python training/build_vyas_astro_dataset.py --max-pdfs 50    # Process first N uncached PDFs per run (resumable)
"""

import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
import hashlib
import json
import os
import re
import subprocess
import tempfile
from pathlib import Path

import pymupdf  # PyMuPDF
from docx import Document
from krutidev_to_unicode import normalize_maybe_krutidev

ROOT = Path(__file__).resolve().parent.parent
BOOKS_DIR = ROOT / "books"
CACHE_DIR = ROOT / "books_converted"
DATABANK_FILE = ROOT / "api" / "nakshatra_jyotisha_databank_v4.json"
OUT_DIR = ROOT / "training"
OUT_JSONL = OUT_DIR / "vyas_astro_train.jsonl"
STATS_JSON = OUT_DIR / "dataset_stats.json"

TESSERACT_EXE = r"C:\Program Files\Tesseract-OCR\tesseract.exe"
SYSTEM_PROMPT = (
    "आप VYAS ASTRA के प्रामाणिक वैदिक ज्योतिष एवं KP दैवज्ञ AI हैं। "
    "पाराशरी, केपी (KP कस्पल सब-लॉर्ड), जैमिनी, नाड़ी और अष्टकवर्ग के शास्त्रीय नियमों के आधार पर "
    "सरल, सटीक और आदरपूर्ण हिंदी में उत्तर दें।"
)


def clean_text(text: str) -> str:
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    text, was_kd = normalize_maybe_krutidev(text)
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def chunk_text(text: str, chunk_size: int = 1300, overlap: int = 120) -> list[str]:
    text = clean_text(text)
    if len(text) < 120:
        return []
    chunks = []
    start = 0
    n = len(text)
    while start < n:
        end = min(n, start + chunk_size)
        if end < n:
            # Try to break on paragraph or sentence boundary
            br = max(text.rfind("\n\n", start + 300, end), text.rfind("।", start + 300, end), text.rfind(". ", start + 300, end))
            if br > start + 200:
                end = br + 1
        part = text[start:end].strip()
        if len(part) >= 120:
            chunks.append(part)
        if end >= n:
            break
        start = max(end - overlap, start + 200)
    return chunks


def make_record(user_q: str, assistant_a: str, source: str) -> dict:
    return {
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_q.strip()},
            {"role": "assistant", "content": assistant_a.strip()},
        ],
        "source": source,
    }


def ocr_png_file(tmp_path: str, tess_lang: str = "hin+eng") -> str:
    try:
        res = subprocess.run(
            [TESSERACT_EXE, tmp_path, "stdout", "-l", tess_lang, "--psm", "6"],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=25,
        )
        return res.stdout.strip()
    except Exception:
        return ""
    finally:
        try:
            os.remove(tmp_path)
        except OSError:
            pass


def extract_pdf_text(pdf_path: Path, skip_ocr: bool = False, max_ocr_pages: int = 150) -> tuple[str, dict]:
    rel = pdf_path.relative_to(BOOKS_DIR)
    cache_file = CACHE_DIR / (str(rel) + ".txt")
    if cache_file.exists() and cache_file.stat().st_size > 80:
        return cache_file.read_text(encoding="utf-8", errors="replace"), {"cached": True, "ocr_pages": 0, "native_pages": 0}

    meta = {"cached": False, "ocr_pages": 0, "native_pages": 0}
    page_texts: dict[int, str] = {}
    ocr_jobs: list[tuple[int, str]] = []
    try:
        doc = pymupdf.open(str(pdf_path))
        total_pages = len(doc)
        for idx in range(total_pages):
            page = doc[idx]
            txt = (page.get_text("text") or "").strip()
            if len(txt) >= 40:
                page_texts[idx] = txt
                meta["native_pages"] += 1
            elif not skip_ocr and os.path.exists(TESSERACT_EXE) and len(ocr_jobs) < max_ocr_pages:
                pix = page.get_pixmap(dpi=150)
                with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tmp:
                    tmp_path = tmp.name
                pix.save(tmp_path)
                ocr_jobs.append((idx, tmp_path))
        doc.close()
    except Exception as e:
        print(f"  [WARN] PDF error {rel}: {e}", flush=True)
        return "", meta

    if ocr_jobs:
        print(f"  [OCR] {rel}: {len(ocr_jobs)}/{total_pages} scanned pages (4 parallel workers)...", flush=True)
        done_cnt = 0
        with ThreadPoolExecutor(max_workers=4) as pool:
            fut_map = {pool.submit(ocr_png_file, p): idx for idx, p in ocr_jobs}
            for fut in as_completed(fut_map):
                idx = fut_map[fut]
                ocr_txt = fut.result()
                if len(ocr_txt) >= 25:
                    page_texts[idx] = ocr_txt
                meta["ocr_pages"] += 1
                done_cnt += 1
                if done_cnt % 15 == 0 or done_cnt == len(ocr_jobs):
                    print(f"    -> {rel}: {done_cnt}/{len(ocr_jobs)} OCR pages done", flush=True)

    parts = [page_texts[i] for i in sorted(page_texts)]
    full_txt = clean_text("\n\n".join(parts))
    if full_txt:
        cache_file.parent.mkdir(parents=True, exist_ok=True)
        cache_file.write_text(full_txt, encoding="utf-8")
    return full_txt, meta


def ingest_books(skip_ocr: bool, max_pdfs: int | None) -> tuple[list[dict], dict]:
    records = []
    seen_hashes = set()
    stats = {"md": 0, "txt": 0, "docx": 0, "jsonl": 0, "pdf_processed": 0, "pdf_cached": 0, "ocr_pages": 0, "native_pages": 0}

    def add_rec(rec: dict):
        h = hashlib.md5((rec["messages"][1]["content"] + "||" + rec["messages"][2]["content"]).encode("utf-8", errors="ignore")).hexdigest()
        if h not in seen_hashes:
            seen_hashes.add(h)
            records.append(rec)

    if not BOOKS_DIR.exists():
        return records, stats

    # 1. Existing JSONL files
    for p in sorted(BOOKS_DIR.rglob("*.jsonl")):
        stats["jsonl"] += 1
        rel = str(p.relative_to(BOOKS_DIR))
        try:
            with p.open("r", encoding="utf-8", errors="replace") as f:
                for line in f:
                    line = line.strip()
                    if not line:
                        continue
                    obj = json.loads(line)
                    if isinstance(obj.get("messages"), list) and len(obj["messages"]) >= 2:
                        u = next((m.get("content", "") for m in obj["messages"] if m.get("role") == "user"), "")
                        a = next((m.get("content", "") for m in obj["messages"] if m.get("role") == "assistant"), "")
                        if u and a:
                            add_rec(make_record(u, a, f"jsonl:{rel}"))
                    else:
                        u = obj.get("instruction") or obj.get("prompt") or obj.get("question") or ""
                        inp = obj.get("input") or obj.get("context") or ""
                        a = obj.get("output") or obj.get("response") or obj.get("answer") or obj.get("text") or ""
                        if inp and u:
                            u = f"{u}\n{inp}"
                        if u and a:
                            add_rec(make_record(str(u), str(a), f"jsonl:{rel}"))
        except Exception as e:
            print(f"  [WARN] JSONL {rel}: {e}")

    # 2. Markdown & Text files
    for ext in ("*.md", "*.txt"):
        for p in sorted(BOOKS_DIR.rglob(ext)):
            stats[ext[2:]] += 1
            rel = str(p.relative_to(BOOKS_DIR))
            title = p.stem.replace("_", " ").replace("-", " ")
            try:
                raw = p.read_text(encoding="utf-8", errors="replace")
                for i, ch in enumerate(chunk_text(raw)):
                    q = f"'{title}' के वैदिक ज्योतिष सिद्धांत (भाग {i+1}) को सरल और प्रामाणिक रूप में समझाएं।"
                    add_rec(make_record(q, ch, f"{ext[2:]}:{rel}"))
            except Exception as e:
                print(f"  [WARN] {rel}: {e}")

    # 3. DOCX files
    for p in sorted(BOOKS_DIR.rglob("*.docx")):
        stats["docx"] += 1
        rel = str(p.relative_to(BOOKS_DIR))
        title = p.stem.replace("_", " ").replace("-", " ")
        try:
            doc = Document(str(p))
            raw = "\n".join(para.text for para in doc.paragraphs if para.text.strip())
            for i, ch in enumerate(chunk_text(raw)):
                q = f"'{title}' (दस्तावेज़ भाग {i+1}) का ज्योतिषीय निष्कर्ष और नियम बताएं।"
                add_rec(make_record(q, ch, f"docx:{rel}"))
        except Exception as e:
            print(f"  [WARN] DOCX {rel}: {e}")

    print(f"  [Stage 1/3] JSONL={stats['jsonl']}, MD={stats['md']}, TXT={stats['txt']}, DOCX={stats['docx']} -> {len(records)} examples so far.", flush=True)

    # 4. PDF files (Native + Scanned OCR)
    pdfs = sorted(BOOKS_DIR.rglob("*.pdf"))
    uncached_done = 0
    for idx, p in enumerate(pdfs, 1):
        rel = str(p.relative_to(BOOKS_DIR))
        cache_file = CACHE_DIR / (str(rel) + ".txt")
        is_cached = cache_file.exists() and cache_file.stat().st_size > 80
        if not is_cached and max_pdfs is not None and uncached_done >= max_pdfs:
            continue

        txt, meta = extract_pdf_text(p, skip_ocr=skip_ocr)
        if meta["cached"]:
            stats["pdf_cached"] += 1
        else:
            uncached_done += 1
            stats["pdf_processed"] += 1
            stats["ocr_pages"] += meta["ocr_pages"]
            stats["native_pages"] += meta["native_pages"]
            print(f"  [{idx}/{len(pdfs)}] PDF {rel} -> native={meta['native_pages']}, ocr={meta['ocr_pages']}, chars={len(txt)}")

        title = p.stem.replace("_", " ").replace("-", " ")
        for i, ch in enumerate(chunk_text(txt)):
            q = f"शास्त्रीय ग्रंथ '{title}' (अंश {i+1}) के अनुसार ज्योतिष नियम व फलादेश बताएं।"
            add_rec(make_record(q, ch, f"pdf:{rel}"))

    return records, stats


def ingest_databank() -> list[dict]:
    records = []
    if not DATABANK_FILE.exists():
        return records
    d = json.loads(DATABANK_FILE.read_text(encoding="utf-8"))

    # Nakshatras
    for nk in d.get("nakshatras", []):
        if not isinstance(nk, dict):
            continue
        nm = nk.get("name_hi") or nk.get("name_en") or nk.get("name") or ""
        lord = nk.get("lord_hi") or nk.get("lord") or ""
        deity = nk.get("deity_hi") or nk.get("deity") or ""
        desc = nk.get("summary_hi") or nk.get("traits_hi") or nk.get("description") or ""
        if nm:
            ans = f"**{nm} नक्षत्र** के स्वामी **{lord}** और अधिष्ठाता देवता **{deity}** हैं। {desc}".strip()
            records.append(make_record(f"{nm} नक्षत्र के स्वामी, देवता और फल बताएं।", ans, "databank:nakshatra"))

    # KP 12 Bhava rules
    for bh in d.get("kp_12_bhava_rules", []):
        if not isinstance(bh, dict):
            continue
        bnum = bh.get("house") or bh.get("bhava") or ""
        signif = bh.get("significations_hi") or bh.get("significations") or bh.get("summary_hi") or ""
        if bnum and signif:
            records.append(
                make_record(
                    f"KP (कृष्णमूर्ति पद्धति) में {bnum}वें भाव से क्या विचार किया जाता है?",
                    f"KP पद्धति में **{bnum}वें भाव** से मुख्यतः: {signif}",
                    "databank:kp_bhava",
                )
            )

    # KP Event Rulebook
    for ev in d.get("kp_event_rulebook", []):
        if not isinstance(ev, dict):
            continue
        topic = ev.get("event_hi") or ev.get("event") or ev.get("domain") or ""
        cusp = ev.get("primary_cusp") or ev.get("cusp") or ""
        pos = ev.get("supporting_houses") or ""
        neg = ev.get("negating_houses") or ""
        if topic:
            ans = f"**{topic}** के लिए मुख्य कस्प **{cusp}** देखा जाता है। सहायक भाव: {pos} तथा बाधक भाव: {neg}। यदि कस्पल सब-लॉर्ड सहायक भावों का कार्येश हो और दशा-गोचर साथ दें, तो घटना निश्चित फलित होती है।"
            records.append(make_record(f"KP ज्योतिष में {topic} का निर्णय कैसे करें?", ans, "databank:kp_event"))

    return records


def main():
    parser = argparse.ArgumentParser(description="Build VYAS ASTRA fine-tuning JSONL from books + databank")
    parser.add_argument("--skip-ocr", action="store_true", help="Skip Tesseract OCR on scanned PDF pages (fast pass)")
    parser.add_argument("--max-pdfs", type=int, default=None, help="Limit newly processed PDFs per run (resumable)")
    args = parser.parse_args()

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    CACHE_DIR.mkdir(parents=True, exist_ok=True)

    print("1. Ingesting books/ (JSONL, MD, TXT, DOCX, PDF+OCR)...")
    book_records, book_stats = ingest_books(skip_ocr=args.skip_ocr, max_pdfs=args.max_pdfs)

    print("2. Ingesting api/nakshatra_jyotisha_databank_v4.json...")
    db_records = ingest_databank()

    all_records = book_records + db_records
    with OUT_JSONL.open("w", encoding="utf-8") as f:
        for r in all_records:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")

    summary = {
        "total_training_examples": len(all_records),
        "book_examples": len(book_records),
        "databank_examples": len(db_records),
        "book_stats": book_stats,
        "output_file": str(OUT_JSONL.relative_to(ROOT)),
    }
    STATS_JSON.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    print("\nDONE:", json.dumps(summary, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
