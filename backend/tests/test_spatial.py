import unittest

from app.spatial import point_in_polygon


SQUARE = {
    "type": "Polygon",
    "coordinates": [[[0, 0], [2, 0], [2, 2], [0, 2], [0, 0]]],
}


class PointInPolygonTests(unittest.TestCase):
    def test_assigns_inside_and_counts_zones(self):
        result = point_in_polygon(
            [{"id": "park-a", "name": "A", "geometry": SQUARE}],
            [
                {"id": "inside", "coordinates": [1, 1]},
                {"id": "outside", "coordinates": [3, 3]},
            ],
        )
        self.assertEqual(result["matched_count"], 1)
        self.assertEqual(result["unmatched_point_ids"], ["outside"])
        self.assertEqual(result["zone_counts"][0]["point_count"], 1)

    def test_polygon_boundary_is_included(self):
        result = point_in_polygon(
            [{"id": "a", "geometry": SQUARE}],
            [{"id": "edge", "coordinates": [0, 1]}],
        )
        self.assertEqual(result["results"][0]["status"], "matched")

    def test_overlapping_zones_are_not_silently_resolved(self):
        result = point_in_polygon(
            [{"id": "a", "geometry": SQUARE}, {"id": "b", "geometry": SQUARE}],
            [{"id": "p", "coordinates": [1, 1]}],
        )
        self.assertEqual(result["ambiguous_point_ids"], ["p"])
        self.assertEqual(len(result["results"][0]["matched_zones"]), 2)

    def test_rejects_invalid_coordinate_ranges(self):
        with self.assertRaises(ValueError):
            point_in_polygon([{"id": "a", "geometry": SQUARE}], [{"id": "p", "coordinates": [181, 0]}])

    def test_rejects_invalid_polygon(self):
        with self.assertRaises(ValueError):
            point_in_polygon([{"id": "a", "geometry": {"type": "Point", "coordinates": [0, 0]}}], [])


if __name__ == "__main__":
    unittest.main()
