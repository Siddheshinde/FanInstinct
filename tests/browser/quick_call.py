"""Verify the opening call with a mocked Gemini service at a narrow phone width."""
import os
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
    page = browser.new_page(viewport={"width":320,"height":780})
    attempts = []
    def analyze(route):
        if route.request.method == "HEAD":
            route.fulfill(status=200, headers={"X-Analysis-Available":"yes"})
            return
        payload = route.request.post_data_json
        assert payload["cursor"] == 8
        assert "field placement" in payload["opinion"]
        attempts.append(payload)
        if len(attempts) == 1:
            route.fulfill(status=503, json={"error":"Service unavailable."})
            return
        route.fulfill(json={"result":{"action":"challenge","support":[],"oppose":[],"context":[],
            "assessment":"insufficient","missing":["Field placements are unavailable."],
            "reasoning":"The scorebook alone cannot establish the field placement.","reflection":"What else would you need to see?"}})
    page.route("**/api/analyze",analyze)
    page.goto(os.environ.get("FANINSTINCT_URL","http://localhost:3000"))
    page.get_by_text("Add a reason before choosing (optional)",exact=True).click()
    page.get_by_label("My reasoning").fill("The field placement looks aggressive.")
    page.get_by_role("button",name="Attack",exact=True).click()
    ask = page.get_by_role("button",name="Ask Gemini about my call")
    ask.click()
    expect(page.get_by_role("alert")).to_be_visible()
    ask.click()
    expect(page.get_by_text("Field placements are unavailable.",exact=True)).to_be_visible()
    page.reload()
    expect(page.get_by_text("Field placements are unavailable.",exact=True)).to_be_visible()
    page.get_by_role("button",name="Watch the next delivery").click()
    expect(page.get_by_text("Your call at 147/4",exact=True)).to_be_visible()
    page.get_by_role("button",name="Keep my view").click()
    page.reload()
    expect(page.get_by_text("Your reflection",exact=True)).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    print("Passed one-tap call, optional reasoning, provider failure and retry, saved AI assessment, automatic comparison and persisted reflection.")
    browser.close()
