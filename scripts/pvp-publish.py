"""Publish a validated Cocos preview and keep two recent managed web builds."""
import fcntl
import re
import shutil
import sys
from pathlib import Path

MARK = ".pvp-generated"
PREVIEW = re.compile(r"pvp-preview(?:-[0-9]+)?")


def managed(output):
    web = output / "web-mobile"
    marker = web / MARK
    return (PREVIEW.fullmatch(output.name) and not output.is_symlink()
            and not web.is_symlink() and marker.is_file() and not marker.is_symlink()
            and (web / "index.html").is_file() and (output / ".pvp.lock").is_file())


def prune(current):
    older = []
    for output in current.parent.iterdir():
        if output != current and managed(output):
            try:
                older.append(((output / "web-mobile" / MARK).stat().st_mtime_ns, output))
            except FileNotFoundError:  # Another port finished pruning.
                continue
    # Keep this build and the most recently published other port.
    for stamp, output in sorted(older, reverse=True)[1:]:
        web = output / "web-mobile"
        try:
            with (output / ".pvp.lock").open("r+") as lock:
                fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
                if managed(output) and (web / MARK).stat().st_mtime_ns == stamp:
                    shutil.rmtree(web)
                    print("Retired", web)
        except (BlockingIOError, FileNotFoundError):
            continue


def publish(stage):
    out = stage.parent
    dest = out / "web-mobile"
    src = stage / "web-mobile"
    if not PREVIEW.fullmatch(out.name) or not stage.name.startswith(".build."):
        sys.exit("Unexpected preview path")
    if dest.is_symlink() or (dest.exists() and not (dest / "assets/main/index.js").is_file()):
        sys.exit("Refusing to replace an unknown output: " + str(dest))
    (src / MARK).touch()
    previous = stage / "previous"
    if dest.exists():
        dest.rename(previous)
    try:
        src.rename(dest)
    except OSError:
        if previous.exists():
            previous.rename(dest)
        raise
    prune(out)


if __name__ == "__main__":
    publish(Path(sys.argv[1]))
