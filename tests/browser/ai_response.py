"""UI checks with explicitly mocked endpoint responses; never calls Gemini."""
import json
import os
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
    page = browser.new_page()
    page.route('**/api/analyze',lambda route:route.fulfill(status=200,headers={'X-Analysis-Available':'yes'}))
    page.goto(os.environ.get('FANINSTINCT_URL','http://localhost:3000'))
    page.get_by_role('button',name='Add my take',exact=True).click()
    original='Field placement must have caused that expensive over.'
    page.get_by_label('Your opinion').fill(original)
    def reply(route):
        req=route.request.post_data_json
        assert req == {'action':'challenge','level':'beginner','cursor':8,'opinion':original}
        result={'action':'challenge','support':[],'oppose':[],'context':[], 'assessment':'insufficient',
                'missing':['The field positions are unavailable.'],'reasoning':'The scorecard cannot establish the field setting.',
                'reflection':'What else would you need to see?'}
        route.fulfill(json={'result':result})
    attempts=[]
    def feedback(route):
        attempts.append(1)
        if len(attempts)==1:
            route.fulfill(status=503,json={'error':'Service temporarily unavailable.'})
        else:
            reply(route)
    page.route('**/api/analyze',feedback)
    page.get_by_role('button',name='Get feedback').click()
    expect(page.get_by_role('button',name='Continue with match facts')).to_be_visible()
    expect(page.get_by_label('Your opinion')).to_have_value(original)
    page.get_by_role('button',name='Retry',exact=True).click()
    expect(page.get_by_text('The field positions are unavailable.',exact=True)).to_be_visible()
    page.get_by_label('Keep my take').check()
    page.get_by_role('button',name='Save my take').click()
    page.get_by_role('button',name='View My Takes').click()
    page.get_by_text('Review Gemini assessment and frozen evidence').click()
    expect(page.get_by_text('The scorecard cannot establish the field setting.')).to_be_visible()
    page.get_by_role('button',name='Match centre',exact=True).click()
    page.unroute('**/api/analyze')
    pending=[]
    page.route('**/api/analyze',lambda route:pending.append(route))
    page.get_by_role('button',name="Situation",exact=True).click()
    page.get_by_role("button",name="Ask for another explanation").click()
    expect(page.get_by_role('button',name='Generating explanation…')).to_be_visible()
    page.get_by_role('button',name='Next delivery',exact=True).click()
    assert pending
    pending[0].fulfill(json={'result':{'action':'explain','summary':'Old snapshot response','why':'','watch':'','evidence':[],'concepts':[]}})
    expect(page.get_by_role('button',name='Ask for another explanation')).to_be_enabled()
    expect(page.get_by_text('Old snapshot response')).to_have_count(0)
    print('Passed mocked AI review, keep/save, assessment retrieval and stale-response isolation.')
    browser.close()
