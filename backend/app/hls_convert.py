"""CLI script to batch-convert existing videos to HLS format.

Usage:
    python -m backend.app.hls_convert [--dry-run]

Scans the database for videos that don't have HLS segments yet and
generates them using ffmpeg.
"""

import argparse
import sys
from pathlib import Path

from backend.app.db import get_conn, init_db
from backend.app.main import generate_hls, FFMPEG_BIN


def main():
    parser = argparse.ArgumentParser(description="Batch-convert existing videos to HLS")
    parser.add_argument("--dry-run", action="store_true", help="Show what would be converted without doing it")
    args = parser.parse_args()

    if not FFMPEG_BIN:
        print("Error: ffmpeg not found in PATH. Install ffmpeg to use HLS conversion.")
        sys.exit(1)

    init_db()

    conn = get_conn()
    try:
        cur = conn.cursor()
        cur.execute("SELECT id, filename, path, hls_path FROM videos ORDER BY id")
        rows = cur.fetchall()
    finally:
        conn.close()

    if not rows:
        print("No videos found in database.")
        return

    pending = [r for r in rows if not r["hls_path"]]
    already = len(rows) - len(pending)

    print(f"Total videos: {len(rows)}, already converted: {already}, pending: {len(pending)}")

    if not pending:
        print("All videos already have HLS segments.")
        return

    if args.dry_run:
        print("\n[DRY RUN] Would convert:")
        for row in pending:
            print(f"  - #{row['id']} {row['filename']} ({row['path']})")
        return

    success = 0
    failed = 0

    for row in pending:
        filepath = Path(row["path"])
        if not filepath.exists():
            print(f"  SKIP #{row['id']} {row['filename']} — file not found: {filepath}")
            failed += 1
            continue

        print(f"  Converting #{row['id']} {row['filename']}...", end=" ", flush=True)
        hls_stem = generate_hls(filepath)

        if hls_stem:
            conn = get_conn()
            try:
                conn.execute("UPDATE videos SET hls_path = ? WHERE id = ?", (hls_stem, row["id"]))
                conn.commit()
            finally:
                conn.close()
            print("OK")
            success += 1
        else:
            print("FAILED")
            failed += 1

    print(f"\nDone. Success: {success}, Failed: {failed}")


if __name__ == "__main__":
    main()
