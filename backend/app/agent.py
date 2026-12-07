"""A bounded, auditable analysis agent.

The agent can run deterministic data tools without an LLM. If an OpenAI-compatible
API key is configured on the server, the same tool registry is exposed to the model.
No user data is persisted by this module.
"""
from __future__ import annotations

import json
import math
import os
import statistics
import urllib.error
import urllib.request
from collections import Counter, defaultdict
from typing import Any


MAX_ROWS = 3000
MAX_COLUMNS = 100
MAX_CELL_CHARS = 4000
MAX_DATASET_CHARS = 3_000_000


def _dataset_rows(dataset: Any) -> tuple[list[dict[str, Any]], list[str]]:
    if not isinstance(dataset, dict):
        return [], []
    if len(json.dumps(dataset, ensure_ascii=False, default=str)) > MAX_DATASET_CHARS:
        raise ValueError("dataset payload exceeds the 3 MB limit")
    rows = dataset.get("rows")
    columns = dataset.get("columns")
    if not isinstance(rows, list) or len(rows) > MAX_ROWS:
        raise ValueError(f"dataset rows must be a list with at most {MAX_ROWS} records")
    if not isinstance(columns, list) or len(columns) > MAX_COLUMNS:
        raise ValueError(f"dataset columns must be a list with at most {MAX_COLUMNS} fields")
    safe_rows: list[dict[str, Any]] = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        safe_rows.append({
            str(k)[:120]: (v[:MAX_CELL_CHARS] if isinstance(v, str) else v)
            for k, v in list(row.items())[:MAX_COLUMNS]
        })
    return safe_rows, [str(c)[:120] for c in columns]


def _number(value: Any) -> float | None:
    if value is None or isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        n = float(value)
    elif isinstance(value, str):
        raw = value.strip().replace(",", "").replace("%", "")
        if not raw:
            return None
        try:
            n = float(raw)
        except ValueError:
            return None
    else:
        return None
    return n if math.isfinite(n) else None


def profile_dataset(dataset: Any) -> dict[str, Any]:
    rows, columns = _dataset_rows(dataset)
    if not rows:
        return {"tool": "profile_dataset", "row_count": 0, "columns": columns, "message": "当前没有可分析的数据记录。"}
    fields = []
    for col in columns:
        values = [r.get(col) for r in rows]
        nonempty = [v for v in values if v not in (None, "")]
        nums = [_number(v) for v in nonempty]
        numeric_count = sum(v is not None for v in nums)
        types = Counter("number" if _number(v) is not None else "text" if isinstance(v, str) else type(v).__name__ for v in nonempty)
        fields.append({
            "name": col,
            "non_empty": len(nonempty),
            "missing": len(rows) - len(nonempty),
            "numeric_count": numeric_count,
            "inferred_type": types.most_common(1)[0][0] if types else "unknown",
            "examples": [str(v)[:100] for v in nonempty[:3]],
        })
    return {"tool": "profile_dataset", "row_count": len(rows), "column_count": len(columns), "fields": fields}


def numeric_summary(dataset: Any, fields: list[str] | None = None) -> dict[str, Any]:
    rows, columns = _dataset_rows(dataset)
    chosen = fields or columns
    output = []
    for field in chosen:
        if field not in columns:
            continue
        values = [n for n in (_number(r.get(field)) for r in rows) if n is not None]
        if not values:
            continue
        output.append({
            "field": field, "count": len(values), "missing_or_non_numeric": len(rows) - len(values),
            "sum": round(sum(values), 6), "mean": round(statistics.mean(values), 6),
            "median": round(statistics.median(values), 6), "min": min(values), "max": max(values),
        })
    return {"tool": "numeric_summary", "fields": output, "note": "仅对可解析为数值的记录计算；不推断单位。 "}


def group_summary(dataset: Any, group_by: str, value_field: str | None = None, limit: int = 20) -> dict[str, Any]:
    rows, columns = _dataset_rows(dataset)
    if group_by not in columns:
        raise ValueError(f"分组字段不存在：{group_by}")
    if value_field and value_field not in columns:
        raise ValueError(f"数值字段不存在：{value_field}")
    groups: dict[str, list[float]] = defaultdict(list)
    counts: Counter[str] = Counter()
    for row in rows:
        raw = row.get(group_by)
        key = "(空值)" if raw in (None, "") else str(raw)
        counts[key] += 1
        if value_field:
            value = _number(row.get(value_field))
            if value is not None:
                groups[key].append(value)
    result = []
    for key, count in counts.most_common(max(1, min(limit, 100))):
        item: dict[str, Any] = {"group": key, "count": count}
        if value_field:
            vals = groups[key]
            item.update({"value_count": len(vals), "sum": round(sum(vals), 6) if vals else None,
                         "mean": round(statistics.mean(vals), 6) if vals else None})
        result.append(item)
    return {"tool": "group_summary", "group_by": group_by, "value_field": value_field, "groups": result}


def trend_analysis(dataset: Any, year_field: str, value_field: str) -> dict[str, Any]:
    rows, columns = _dataset_rows(dataset)
    if year_field not in columns or value_field not in columns:
        raise ValueError("趋势分析字段不存在")
    points: dict[int, list[float]] = defaultdict(list)
    for row in rows:
        year_num = _number(row.get(year_field))
        val = _number(row.get(value_field))
        if year_num is not None and val is not None:
            points[int(year_num)].append(val)
    series = [{"year": year, "value": round(statistics.mean(vals), 6), "records": len(vals)}
              for year, vals in sorted(points.items())]
    for i, point in enumerate(series):
        point["yoy_percent"] = None
        if i and series[i]["year"] == series[i-1]["year"] + 1 and series[i-1]["value"] != 0:
            point["yoy_percent"] = round((point["value"] / series[i-1]["value"] - 1) * 100, 4)
    return {"tool": "trend_analysis", "year_field": year_field, "value_field": value_field,
            "points": series, "note": "同一年多条记录先取算术平均；仅连续年份计算同比。未推断缺失年份。"}


def spatial_readiness(dataset: Any) -> dict[str, Any]:
    if not isinstance(dataset, dict):
        return {"tool": "spatial_readiness", "ready": False, "reason": "没有上传空间数据。"}
    kind = dataset.get("kind", "table")
    crs = dataset.get("crs")
    return {
        "tool": "spatial_readiness", "kind": kind,
        "feature_count": len(dataset.get("features", [])) if isinstance(dataset.get("features"), list) else 0,
        "crs": crs,
        "ready_for_metric_analysis": bool(crs),
        "warning": "未声明 CRS 时，不执行距离、面积、缓冲区或空间叠加分析。" if not crs else "请确认 CRS 与坐标单位符合分析要求。",
    }


TOOL_SCHEMAS = [
    {"type": "function", "function": {"name": "profile_dataset", "description": "查看已上传表格的数据量、字段、缺失值和类型画像。", "parameters": {"type": "object", "properties": {}, "additionalProperties": False}}},
    {"type": "function", "function": {"name": "numeric_summary", "description": "对表格中的数值字段计算数量、合计、均值、中位数、最小值和最大值。", "parameters": {"type": "object", "properties": {"fields": {"type": "array", "items": {"type": "string"}}}, "additionalProperties": False}}},
    {"type": "function", "function": {"name": "group_summary", "description": "按一个字段分组统计记录数，可同时汇总一个数值字段。", "parameters": {"type": "object", "properties": {"group_by": {"type": "string"}, "value_field": {"type": ["string", "null"]}, "limit": {"type": "integer"}}, "required": ["group_by"], "additionalProperties": False}}},
    {"type": "function", "function": {"name": "trend_analysis", "description": "按年份字段和数值字段生成年度均值序列及连续年份同比。", "parameters": {"type": "object", "properties": {"year_field": {"type": "string"}, "value_field": {"type": "string"}}, "required": ["year_field", "value_field"], "additionalProperties": False}}},
    {"type": "function", "function": {"name": "spatial_readiness", "description": "检查上传空间数据是否声明 CRS，并判断是否允许开展度量空间分析。", "parameters": {"type": "object", "properties": {}, "additionalProperties": False}}},
]


def _run_tool(name: str, arguments: dict[str, Any], dataset: Any) -> dict[str, Any]:
    if name == "profile_dataset":
        return profile_dataset(dataset)
    if name == "numeric_summary":
        return numeric_summary(dataset, arguments.get("fields"))
    if name == "group_summary":
        return group_summary(dataset, str(arguments.get("group_by", "")), arguments.get("value_field"), int(arguments.get("limit", 20)))
    if name == "trend_analysis":
        return trend_analysis(dataset, str(arguments.get("year_field", "")), str(arguments.get("value_field", "")))
    if name == "spatial_readiness":
        return spatial_readiness(dataset)
    raise ValueError(f"不允许调用未注册的工具：{name}")


def _fallback(message: str, dataset: Any) -> dict[str, Any]:
    rows, columns = _dataset_rows(dataset)
    text = message.lower()
    results: list[dict[str, Any]] = []
    if not rows:
        return {
            "mode": "local_tools", "message": "我已经理解你的分析目标。当前没有收到可分析的数据文件。请上传 CSV 表格（最多 3,000 行）后，我就能实际执行字段画像、描述统计和分组分析。你也可以先让我帮你拆解研究框架。\n\n目前运行的是本地规则编排模式，不是大模型对话；不会伪称已经完成计算。",
            "steps": ["解析任务意图", "检查当前会话是否附带数据", "等待数据后调用分析工具"],
            "tool_results": [],
        }
    if any(k in text for k in ["空间", "crs", "坐标", "地理", "geojson", "选址", "缓冲区"]):
        results.append(spatial_readiness(dataset))
    if any(k in text for k in ["字段", "数据概况", "数据质量", "缺失", "画像", "检查数据", "看看数据"]):
        results.append(profile_dataset(dataset))
    if any(k in text for k in ["分组", "结构", "行业", "类别", "分类", "园区", "地区"]):
        group_field = next((c for c in columns if any(k in c.lower() for k in ["行业", "类别", "产业", "园区", "地区", "区县", "类型"])), None)
        if group_field:
            results.append(group_summary(dataset, group_field))
    if any(k in text for k in ["趋势", "同比", "增长", "年度"]):
        year_field = next((c for c in columns if any(k in c.lower() for k in ["年份", "年度", "year", "时间"])), None)
        numeric_field = next((c for c in columns if c != year_field and any(_number(r.get(c)) is not None for r in rows)), None)
        if year_field and numeric_field:
            results.append(trend_analysis(dataset, year_field, numeric_field))
    if any(k in text for k in ["统计", "描述", "均值", "总量", "数值", "分析"]) and not results:
        results.append(numeric_summary(dataset))
    if not results:
        results.append(profile_dataset(dataset))
    return {
        "mode": "local_tools",
        "message": "已在当前会话数据上执行分析工具。以下结果来自实际上传记录；如果你希望进一步分析，请告诉我具体分组字段、指标字段或比较口径。",
        "steps": ["识别任务意图", "读取本次上传的数据（不写入服务器数据库）", "选择并执行注册工具", "返回结构化结果"],
        "tool_results": results,
    }


def _call_model(message: str, dataset: Any, history: list[dict[str, str]] | None = None) -> dict[str, Any]:
    api_key = os.getenv("OPENAI_API_KEY")
    if not api_key:
        return _fallback(message, dataset)
    base_url = os.getenv("OPENAI_BASE_URL", "https://api.openai.com/v1").rstrip("/")
    model = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
    rows, columns = _dataset_rows(dataset)
    context = {"filename": dataset.get("filename") if isinstance(dataset, dict) else None,
               "columns": columns, "row_count": len(rows),
               "sample_rows": rows[:8]}
    messages = [
        {"role": "system", "content": (
            "你是 GeoStrategy AI，一个通用数据与空间研究分析 Agent。先理解目标，再调用已注册工具；"
            "不得编造计算结果、单位、数据年份或 CRS。若数据不足，明确指出并询问最关键缺口。"
            "将事实、推断、假设分开；不要把相关性说成因果，不要把空间邻近说成供应链关系。"
            "工具只在本次请求提供的数据上运行，不持久化数据。回答中文、清晰简洁。"
        )},
    ]
    for item in (history or [])[-10:]:
        if isinstance(item, dict) and item.get("role") in ("user", "assistant") and isinstance(item.get("content"), str):
            messages.append({"role": item["role"], "content": item["content"][:4000]})
    messages.append({"role": "user", "content": message + "\n\n本次数据上下文（仅样本，工具可访问本次完整数据）：\n" + json.dumps(context, ensure_ascii=False, default=str)})
    tool_results: list[dict[str, Any]] = []
    steps = ["理解用户目标与数据上下文"]
    for _ in range(4):
        body = json.dumps({"model": model, "messages": messages, "tools": TOOL_SCHEMAS,
                           "tool_choice": "auto", "temperature": 0.2}, ensure_ascii=False).encode()
        request = urllib.request.Request(
            f"{base_url}/chat/completions", data=body,
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(request, timeout=45) as response:
                result = json.loads(response.read().decode("utf-8"))
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
            raise RuntimeError(f"大模型服务请求失败：{exc}") from exc
        choice = result.get("choices", [{}])[0].get("message", {})
        calls = choice.get("tool_calls") or []
        if not calls:
            return {"mode": "llm_agent", "message": choice.get("content") or "模型没有返回文本内容。",
                    "steps": steps, "tool_results": tool_results}
        messages.append(choice)
        for call in calls:
            function = call.get("function", {})
            name = function.get("name", "")
            try:
                args = json.loads(function.get("arguments") or "{}")
                output = _run_tool(name, args, dataset)
                tool_results.append(output)
                steps.append(f"执行工具：{name}")
                tool_content = json.dumps(output, ensure_ascii=False, default=str)
            except Exception as exc:  # tool errors are returned to the model for recovery
                tool_content = json.dumps({"error": str(exc)}, ensure_ascii=False)
            messages.append({"role": "tool", "tool_call_id": call.get("id"), "content": tool_content})
    return {"mode": "llm_agent", "message": "已达到本轮工具调用上限。请缩小任务范围或分步提出问题。",
            "steps": steps, "tool_results": tool_results}


def run_agent(message: str, dataset: Any = None, history: Any = None) -> dict[str, Any]:
    if not message or not message.strip():
        raise ValueError("message 不能为空")
    if len(message) > 8000:
        raise ValueError("message 最长 8000 个字符")
    _dataset_rows(dataset)
    try:
        safe_history = [item for item in history if isinstance(item, dict)] if isinstance(history, list) else []
        return _call_model(message.strip(), dataset, safe_history)
    except RuntimeError as exc:
        # A configured provider failing should be visible, not silently disguised as an AI answer.
        return {"mode": "provider_error", "message": str(exc),
                "steps": ["已检测到模型服务配置，但请求失败"], "tool_results": []}
