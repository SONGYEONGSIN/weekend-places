"""data/places.json 검사 (PR 마다 GitHub Actions 에서 실행, 읽기만 한다).

- 모든 장소에 region·name·desc 가 비어 있지 않은지, region 이 regions 목록에 있는지
- indoor 가 true 나 false 인지
- image 주소가 실제로 이미지로 열리는지 (http(s) 는 Content-Type: image/*, images/ 경로는 파일이 있는지)
"""
import json, pathlib, sys, time, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
UA = {"User-Agent": "weekend-places-data-check/1.0 (GitHub Actions; static class project)"}


def opens_as_image(url):
    last = ""
    for attempt in range(3):
        for method in ("HEAD", "GET"):
            try:
                req = urllib.request.Request(url, headers=UA, method=method)
                with urllib.request.urlopen(req, timeout=20) as r:
                    ct = r.headers.get("Content-Type", "")
                    if r.status == 200 and ct.startswith("image/"):
                        return True, ct
                    last = f"HTTP {r.status}, Content-Type {ct or '없음'}"
            except Exception as e:  # noqa: BLE001 - 어떤 이유든 '안 열림'으로 보고
                last = str(e)
        time.sleep(1 + attempt)
    return False, last


def main():
    data = json.loads((ROOT / "data/places.json").read_text(encoding="utf-8"))
    regions, places = data.get("regions", []), data.get("places", [])
    errors = []
    for i, p in enumerate(places, 1):
        tag = f"#{i} {p.get('name') or '(이름 없음)'}"
        for key in ("region", "name", "desc"):
            if not isinstance(p.get(key), str) or not p[key].strip():
                errors.append(f"{tag}: {key} 가 비어 있어요")
        if p.get("region") and p["region"] not in regions:
            errors.append(f"{tag}: region '{p['region']}' 이 regions 목록에 없어요")
        if not isinstance(p.get("indoor"), bool):
            errors.append(f"{tag}: indoor 는 true 나 false 여야 해요 (지금: {json.dumps(p.get('indoor'), ensure_ascii=False)})")
        img = p.get("image")
        if not img:
            errors.append(f"{tag}: image 가 없어요")
        elif img.startswith(("http://", "https://")):
            ok, why = opens_as_image(img)
            if not ok:
                errors.append(f"{tag}: image 가 이미지로 열리지 않아요 ({why}) → {img}")
        elif not (ROOT / img).is_file():
            errors.append(f"{tag}: image 파일이 저장소에 없어요 → {img}")
    print(f"장소 {len(places)}곳 검사")
    if errors:
        print(f"\n✕ 문제 {len(errors)}개")
        for e in errors:
            print(" -", e)
        sys.exit(1)
    print("✓ 모두 통과")


if __name__ == "__main__":
    main()
