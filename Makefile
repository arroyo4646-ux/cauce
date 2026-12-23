.PHONY: test bridge-test validate-fixtures validate-pbxproj demo serve preview

test: bridge-test validate-fixtures

bridge-test:
	cd bridge && npm test

validate-fixtures:
	node tools/validate-fixtures.mjs fixtures

validate-pbxproj:
	python3 tools/validate-pbxproj.py

demo:
	cd bridge && npm run demo

serve:
	cd bridge && npm start

preview:
	python3 -m http.server 8787 --directory web
