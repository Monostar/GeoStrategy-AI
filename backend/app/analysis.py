"""Pure analysis functions. They accept only supplied observations; they never fabricate missing values."""
from __future__ import annotations
from math import isfinite
from typing import Any


def _number(value: Any, label: str) -> float:
    try:
        result = float(value)
    except (TypeError, ValueError):
        raise ValueError(f"{label} must be numeric") from None
    if not isfinite(result):
        raise ValueError(f"{label} must be finite")
    return result


def calculate_trend(observations: list[dict[str, Any]]) -> dict[str, Any]:
    """Calculate year-on-year growth and endpoint CAGR from comparable annual values."""
    if len(observations) < 2:
        raise ValueError("at least two annual observations are required")
    cleaned = []
    seen_years: set[int] = set()
    for item in observations:
        year = int(_number(item.get("year"), "year"))
        value = _number(item.get("value"), "value")
        if year in seen_years:
            raise ValueError(f"duplicate year: {year}")
        seen_years.add(year)
        cleaned.append({"year": year, "value": value})
    cleaned.sort(key=lambda item: item["year"])
    points = []
    for index, item in enumerate(cleaned):
        yoy = None
        if index and item["year"] - cleaned[index - 1]["year"] == 1:
            previous = cleaned[index - 1]["value"]
            if previous != 0:
                yoy = (item["value"] / previous - 1) * 100
        points.append({**item, "yoy_percent": yoy})
    first, last = cleaned[0], cleaned[-1]
    years = last["year"] - first["year"]
    cagr = None
    if years > 0 and first["value"] > 0 and last["value"] >= 0:
        cagr = ((last["value"] / first["value"]) ** (1 / years) - 1) * 100
    return {"points": points, "cagr_percent": cagr, "period_years": years}


def minmax_normalize(values: list[float | int | None], direction: str = "positive") -> list[float | None]:
    """Normalize one criterion across alternatives to 0..100; preserve missing values."""
    if direction not in {"positive", "negative"}:
        raise ValueError("direction must be 'positive' or 'negative'")
    present = [_number(v, "value") for v in values if v is not None]
    if not present:
        return [None for _ in values]
    low, high = min(present), max(present)
    output: list[float | None] = []
    for value in values:
        if value is None:
            output.append(None)
            continue
        number = _number(value, "value")
        scaled = 50.0 if high == low else (number - low) / (high - low) * 100
        if direction == "negative":
            scaled = 100 - scaled
        output.append(round(scaled, 6))
    return output


def weighted_score(
    criteria: list[dict[str, Any]],
    min_coverage: float = 0.8,
    hard_constraints_pass: bool = True,
) -> dict[str, Any]:
    """Weighted score for already-normalized criterion values (0..100)."""
    if not 0 < min_coverage <= 1:
        raise ValueError("min_coverage must be in (0, 1]")
    if not criteria:
        raise ValueError("at least one criterion is required")
    total_weight = 0.0
    available_weight = 0.0
    weighted_sum = 0.0
    details = []
    for item in criteria:
        weight = _number(item.get("weight"), "weight")
        if weight < 0:
            raise ValueError("weights cannot be negative")
        total_weight += weight
        value = item.get("value")
        if value is None:
            details.append({"id": item.get("id"), "value": None, "weight": weight, "used": False})
            continue
        score = _number(value, "normalized score")
        if not 0 <= score <= 100:
            raise ValueError("normalized scores must be between 0 and 100")
        available_weight += weight
        weighted_sum += score * weight
        details.append({"id": item.get("id"), "value": score, "weight": weight, "used": True})
    if total_weight <= 0:
        raise ValueError("total weight must be greater than zero")
    coverage = available_weight / total_weight
    if not hard_constraints_pass:
        return {"status": "ineligible", "score": None, "coverage": coverage, "criteria": details}
    if coverage < min_coverage or available_weight <= 0:
        return {"status": "insufficient_data", "score": None, "coverage": coverage, "criteria": details}
    return {
        "status": "scored",
        "score": round(weighted_sum / available_weight, 4),
        "coverage": round(coverage, 6),
        "criteria": details,
    }
