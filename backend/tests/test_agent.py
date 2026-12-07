import unittest

from app.agent import profile_dataset, numeric_summary, group_summary, trend_analysis, run_agent


DATASET = {
    "filename": "sample.csv",
    "columns": ["年份", "行业", "产值"],
    "rows": [
        {"年份": 2022, "行业": "汽车", "产值": 100},
        {"年份": 2023, "行业": "汽车", "产值": 120},
        {"年份": 2022, "行业": "生物医药", "产值": 50},
        {"年份": 2023, "行业": "生物医药", "产值": None},
    ],
}


class AgentToolTests(unittest.TestCase):
    def test_profile_counts_missing(self):
        result = profile_dataset(DATASET)
        self.assertEqual(result["row_count"], 4)
        self.assertEqual(result["column_count"], 3)
        output_field = next(x for x in result["fields"] if x["name"] == "产值")
        self.assertEqual(output_field["missing"], 1)

    def test_numeric_summary(self):
        result = numeric_summary(DATASET, ["产值"])
        self.assertEqual(result["fields"][0]["count"], 3)
        self.assertEqual(result["fields"][0]["sum"], 270)

    def test_group_summary(self):
        result = group_summary(DATASET, "行业", "产值")
        self.assertEqual(result["groups"][0]["group"], "汽车")
        self.assertEqual(result["groups"][0]["sum"], 220)

    def test_trend_only_adjacent_years_yoy(self):
        result = trend_analysis(DATASET, "年份", "产值")
        self.assertEqual(result["points"][0]["year"], 2022)
        self.assertAlmostEqual(result["points"][1]["yoy_percent"], 70.0)

    def test_fallback_runs_actual_tools_without_model_key(self):
        result = run_agent("请检查数据字段和缺失情况", DATASET)
        self.assertEqual(result["mode"], "local_tools")
        self.assertTrue(result["tool_results"])
        self.assertEqual(result["tool_results"][0]["tool"], "profile_dataset")

    def test_no_data_asks_for_upload_instead_of_fabricating(self):
        result = run_agent("分析嘉定汽车产业")
        self.assertEqual(result["mode"], "local_tools")
        self.assertEqual(result["tool_results"], [])
        self.assertIn("上传 CSV", result["message"])

    def test_rejects_oversized_dataset(self):
        with self.assertRaises(ValueError):
            profile_dataset({"columns": ["a"], "rows": [{"a": 1}] * 3001})


if __name__ == "__main__":
    unittest.main()
