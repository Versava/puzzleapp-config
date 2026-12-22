"""Check play/puzzles.json without using any code from the app.

    python3 scripts/validate_web_puzzles.py [FILE] [--against APP_BOARDS]

It checks the format, that every region is one connected piece, that every
board has exactly one solution, and that no two boards are the same, also when
rotated or mirrored. --against compares with a private list of app boards,
one region string per line.

The solver is deliberately simple and unlike the generator's own search: it
lists every way to place one star per row and column with no two touching, then
counts how many of those also put one star in each region. Nothing is skipped,
so a count of one is a proof.
"""

import argparse
from collections import Counter
from datetime import date, timedelta
from functools import lru_cache
from itertools import permutations
import json
from pathlib import Path
import re
import string
import sys

DEFAULT = Path(__file__).resolve().parent.parent / "play/puzzles.json"
COUNT = 365
START = date(2027, 1, 1)
SIZES = range(5, 8)


@lru_cache(maxsize=None)
def placements(size):
    """All star columns by row. Only neighbouring rows can hold touching stars."""
    return [
        columns
        for columns in permutations(range(size))
        if all(abs(a - b) > 1 for a, b in zip(columns, columns[1:]))
    ]


def solutions(size, regions):
    return [
        columns
        for columns in placements(size)
        if len({regions[row * size + column] for row, column in enumerate(columns)}) == size
    ]


def connected(size, regions, letter):
    cells = {divmod(i, size) for i, value in enumerate(regions) if value == letter}
    reached, waiting = set(), [min(cells)]
    while waiting:
        cell = waiting.pop()
        if cell in cells and cell not in reached:
            reached.add(cell)
            row, column = cell
            waiting += [(row - 1, column), (row + 1, column), (row, column - 1), (row, column + 1)]
    return reached == cells


def shape(size, regions):
    """The same value for a board, its rotations, mirror images and relabelling."""
    grid = [regions[i : i + size] for i in range(0, size * size, size)]
    views = []
    for _ in range(4):
        grid = list(zip(*grid[::-1]))
        for view in (grid, [row[::-1] for row in grid]):
            names = {}
            views.append(tuple(names.setdefault(x, len(names)) for row in view for x in row))
    return min(views)


def no_duplicate_keys(pairs):
    if len(dict(pairs)) != len(pairs):
        raise ValueError("a JSON object repeats a key")
    return dict(pairs)


def check_puzzle(puzzle):
    """Return the problems of one entry, most basic first."""
    if not isinstance(puzzle, dict) or set(puzzle) != {"size", "stars", "regions"}:
        return ["must have exactly size, stars and regions"]
    size, stars, regions = puzzle["size"], puzzle["stars"], puzzle["regions"]
    if type(size) is not int or size not in SIZES:
        return [f"unsupported size {size!r}"]
    if type(stars) is not int or stars != 1:
        return [f"unsupported star count {stars!r}"]
    if not isinstance(regions, str) or not re.fullmatch(f"[A-Z]{{{size * size}}}", regions):
        return [f"regions must be {size * size} capital letters"]
    letters = sorted(set(regions))
    if letters != list(string.ascii_uppercase[:size]):
        return [f"must use the letters A to {string.ascii_uppercase[size - 1]}"]
    problems = [
        f"region {letter} is not one connected piece"
        for letter in letters
        if not connected(size, regions, letter)
    ]
    found = len(solutions(size, regions))
    if found != 1:
        problems.append(f"has {found} solutions, not one")
    return problems


def main():
    parser = argparse.ArgumentParser(description="Check the website's Star Battle boards.")
    parser.add_argument("file", nargs="?", type=Path, default=DEFAULT)
    parser.add_argument("--against", type=Path, help="text file with one app board per line")
    options = parser.parse_args()

    try:
        data = json.loads(options.file.read_text("utf-8"), object_pairs_hook=no_duplicate_keys)
    except (OSError, ValueError) as error:
        sys.exit(f"Cannot read {options.file}: {error}")
    if not isinstance(data, dict) or set(data) != {"version", "game", "start", "puzzles"}:
        sys.exit("The file must have exactly version, game, start and puzzles.")
    problems = []
    if type(data["version"]) is not int or data["version"] != 1:
        problems.append("version must be 1")
    if data["game"] != "star-battle":
        problems.append("game must be star-battle")
    if data["start"] != START.isoformat():
        problems.append(f"start must be {START}")
    puzzles = data["puzzles"]
    if not isinstance(puzzles, list) or len(puzzles) != COUNT:
        sys.exit(f"puzzles must be a list of {COUNT} entries.")

    seen, sizes, valid = {}, Counter(), 0
    for index, puzzle in enumerate(puzzles):
        name = f"puzzle {index} ({START + timedelta(days=index)})"
        found = check_puzzle(puzzle)
        problems += [f"{name}: {problem}" for problem in found]
        if found:
            continue
        valid += 1
        weekend = (START + timedelta(days=index)).weekday() >= 5
        sizes[puzzle["size"], "weekends" if weekend else "weekdays"] += 1
        key = shape(puzzle["size"], puzzle["regions"])
        if key in seen:
            problems.append(f"{name}: same board as puzzle {seen[key]}")
        seen.setdefault(key, index)

    print(f"Puzzles: {len(puzzles)}; well formed, connected, exactly one solution: {valid}")
    print(f"Different boards, counting rotations and mirror images as the same: {len(seen)}")
    for (size, when), number in sorted(sizes.items()):
        print(f"  {size}x{size} on {when}: {number}")

    if options.against:
        boards = options.against.read_text("ascii").split()
        if not boards:
            sys.exit("The list of app boards is empty.")
        app = {shape(round(len(board) ** 0.5), board) for board in boards}
        matches = sorted(seen[key] for key in seen.keys() & app)
        print(f"Compared with {len(boards)} app boards: {len(matches)} matches")
        problems += [f"puzzle {index}: is an app board" for index in matches]

    for problem in problems:
        print(f"PROBLEM: {problem}", file=sys.stderr)
    print("FAILED" if problems else "OK")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
