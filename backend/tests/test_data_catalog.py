import unittest
from app.data_catalog import get_layer, list_layers

class DataCatalogTests(unittest.TestCase):
 def test_catalog_has_known_source_layers(self):
  ids={item["id"] for item in list_layers()}
  self.assertIn("jiading_104_parcels",ids)
  self.assertIn("jiading_high_tech_enterprises_2018_2020_census",ids)
  self.assertIn("jiading_industrial_land",ids)
 def test_search_by_theme(self):
  results=list_layers(theme="企业")
  self.assertTrue(results)
  self.assertTrue(all("企业" in item["themes"] for item in results))
 def test_layer_details_keep_crs_uncertainty(self):
  layer=get_layer("jiading_104_parcels")
  self.assertIsNotNone(layer)
  self.assertIn("unknown_reader_crs",layer["crs_status"])
 def test_unknown_layer_returns_none(self):
  self.assertIsNone(get_layer("not-a-real-layer"))

if __name__ == "__main__": unittest.main()
