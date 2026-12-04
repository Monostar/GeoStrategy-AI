import unittest
from app.analysis import calculate_trend, minmax_normalize, weighted_score


class TrendTests(unittest.TestCase):
    def test_sorts_and_calculates_growth(self):
        result = calculate_trend([{"year": 2022, "value": 100}, {"year": 2020, "value": 81}, {"year": 2021, "value": 90}])
        self.assertEqual([p["year"] for p in result["points"]], [2020, 2021, 2022])
        self.assertAlmostEqual(result["points"][1]["yoy_percent"], 11.111111, places=4)
        self.assertAlmostEqual(result["cagr_percent"], 11.111111, places=4)

    def test_gap_year_does_not_claim_yoy(self):
        result = calculate_trend([{"year": 2020, "value": 100}, {"year": 2022, "value": 121}])
        self.assertIsNone(result["points"][1]["yoy_percent"])
        self.assertAlmostEqual(result["cagr_percent"], 10.0, places=4)

    def test_duplicate_year_rejected(self):
        with self.assertRaises(ValueError):
            calculate_trend([{"year": 2020, "value": 1}, {"year": 2020, "value": 2}])


class NormalizationTests(unittest.TestCase):
    def test_positive_and_negative_directions(self):
        self.assertEqual(minmax_normalize([10, 20, 30]), [0, 50, 100])
        self.assertEqual(minmax_normalize([10, 20, 30], "negative"), [100, 50, 0])

    def test_missing_values_remain_missing(self):
        self.assertEqual(minmax_normalize([2, None, 6]), [0, None, 100])


class ScoringTests(unittest.TestCase):
    def test_missing_weight_reduces_coverage_and_renormalizes(self):
        result = weighted_score([
            {"id": "a", "value": 80, "weight": 0.5},
            {"id": "b", "value": None, "weight": 0.25},
            {"id": "c", "value": 60, "weight": 0.25},
        ], min_coverage=0.7)
        self.assertEqual(result["status"], "scored")
        self.assertAlmostEqual(result["score"], 73.3333, places=3)
        self.assertEqual(result["coverage"], 0.75)

    def test_insufficient_coverage_does_not_score(self):
        result = weighted_score([{"id": "a", "value": 80, "weight": 0.2}, {"id": "b", "value": None, "weight": 0.8}])
        self.assertEqual(result["status"], "insufficient_data")
        self.assertIsNone(result["score"])

    def test_hard_constraint_blocks_score(self):
        result = weighted_score([{"id": "a", "value": 90, "weight": 1}], hard_constraints_pass=False)
        self.assertEqual(result["status"], "ineligible")
        self.assertIsNone(result["score"])


if __name__ == "__main__":
    unittest.main()
