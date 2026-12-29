"""Mirror the Firestore `covers` collection into covers/<book id>.webp.

Only covers that are new or changed are downloaded. covers/index.json records
which version of each cover has a file, and the site reads it.
"""
import base64
import io
import json
import pathlib
import re
import sys
import urllib.parse
import urllib.request
from datetime import datetime

from PIL import Image

API = ("https://firestore.googleapis.com/v1/projects/story-vault-8cebe"
       "/databases/(default)/documents/covers")
OUT = pathlib.Path("covers")
INDEX = OUT / "index.json"


def get(url):
    with urllib.request.urlopen(url, timeout=60) as response:
        return json.load(response)


def list_versions():
    """Book id -> cover version (milliseconds), without downloading images."""
    versions, token = {}, ""
    while True:
        query = {"pageSize": 300, "mask.fieldPaths": "updatedAt"}
        if token:
            query["pageToken"] = token
        page = get(f"{API}?{urllib.parse.urlencode(query)}")
        for doc in page.get("documents", []):
            book_id = doc["name"].rsplit("/", 1)[1]
            if not re.fullmatch(r"[A-Za-z0-9_-]+", book_id):
                print(f"Skipping unexpected id {book_id!r}")
                continue
            stamp = doc.get("fields", {}).get("updatedAt", {}).get("timestampValue")
            stamp = datetime.fromisoformat((stamp or doc["updateTime"]).replace("Z", "+00:00"))
            versions[book_id] = int(stamp.timestamp() * 1000)
        token = page.get("nextPageToken")
        if not token:
            return versions


def convert(book_id):
    data_url = get(f"{API}/{book_id}")["fields"]["dataUrl"]["stringValue"]
    image = Image.open(io.BytesIO(base64.b64decode(data_url.split(",", 1)[1])))
    image = image.convert("RGB")
    image.thumbnail((400, 620), Image.LANCZOS)
    image.save(OUT / f"{book_id}.webp", "WEBP", quality=75, method=6)


def main():
    OUT.mkdir(exist_ok=True)
    old = json.loads(INDEX.read_text()) if INDEX.exists() else {}
    versions = list_versions()
    # An empty answer is far more likely a fault than a library with no covers.
    if not versions:
        sys.exit("The database returned no covers, so nothing was changed.")

    index, failed = {}, []
    for book_id, version in sorted(versions.items()):
        if old.get(book_id) != version or not (OUT / f"{book_id}.webp").exists():
            try:
                convert(book_id)
                print(f"Converted {book_id}")
            except Exception as error:  # one bad cover must not block the rest
                print(f"Could not convert {book_id}: {error}")
                failed.append(book_id)
                continue
        index[book_id] = version

    for path in OUT.glob("*.webp"):
        if path.stem not in versions:
            path.unlink()
            print(f"Removed {path.stem}")

    INDEX.write_text(json.dumps(index, indent=0, sort_keys=True) + "\n")
    if failed:
        sys.exit(f"{len(failed)} cover(s) could not be converted.")


if __name__ == "__main__":
    main()
