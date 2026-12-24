#!/usr/bin/env python3
"""Uses the Pro ZIP the way a customer does: unpack, open from file://, connect to a (fake) Home Assistant.

The ZIP is built into a temporary folder, so dist/ is never touched.
Only one browser runs at a time. Run: python3 test_customer.py
"""
from __future__ import annotations

import datetime
import json
import os
import pathlib
import sys
import tempfile
import time
import unittest
import zipfile

os.environ["TZ"] = "Europe/Berlin"  # the browser inherits it; HA history is in UTC
time.tzset()

ROOT = pathlib.Path(__file__).resolve().parent
sys.path[:0] = [str(ROOT), str(ROOT / "pro")]

import build_pro_pack  # noqa: E402
from fake_ha import TOKEN, FakeHA  # noqa: E402

SQUARE = [[0, 0], [4, 0], [4, 3], [0, 3]]
DASH = "window.__F2T_DASHBOARD__"
KIOSK = {"kiosk": True, "lockCamera": True, "nightDim": True}


class CustomerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        from playwright.sync_api import sync_playwright

        cls.tmp = tempfile.TemporaryDirectory()
        cls.dir = pathlib.Path(cls.tmp.name)
        saved = build_pro_pack.DIST_DIR, build_pro_pack.OUT_HTML, build_pro_pack.OUT_ZIP
        build_pro_pack.DIST_DIR = cls.dir
        build_pro_pack.OUT_HTML, build_pro_pack.OUT_ZIP = cls.dir / "build.html", cls.dir / "pro.zip"
        try:
            _, html = build_pro_pack.build_pro_html()
            build_pro_pack.build_pro_zip(html)
        finally:
            build_pro_pack.DIST_DIR, build_pro_pack.OUT_HTML, build_pro_pack.OUT_ZIP = saved
        zipfile.ZipFile(cls.dir / "pro.zip").extractall(cls.dir / "zip")
        cls.studio = (cls.dir / "zip" / "floorplan2twin-pro-studio.html").as_uri()
        cls.states = json.loads((cls.dir / "zip" / "samples" / "ha-states-sample.json").read_text("utf-8"))
        cls.pw = sync_playwright().start()
        cls.browser = cls.pw.chromium.launch()

    @classmethod
    def tearDownClass(cls) -> None:
        cls.browser.close()
        cls.pw.stop()
        cls.tmp.cleanup()

    def open(self, url: str | None = None, before=None, **ctx):
        ctx = {"viewport": {"width": 1440, "height": 900}, **ctx}
        context = self.browser.new_context(**ctx)
        context.set_default_timeout(5000)
        self.addCleanup(context.close)
        page = context.new_page()
        self.errors: list[str] = []
        self.outside: list[str] = []
        page.on("pageerror", lambda e: self.errors.append(str(e)))
        page.on("request", lambda r: None if r.url.startswith(("file:", "data:", "blob:")) else self.outside.append(r.url))
        if before:
            before(page)
        page.goto(url or self.studio)
        page.wait_for_timeout(250)
        return page

    def fake_ha(self, states=None, **kw) -> FakeHA:
        ha = FakeHA(json.loads(json.dumps(states or self.states)), root=self.dir, **kw)
        self.addCleanup(ha.stop)
        return ha

    def export(self, page, name: str, options: dict) -> pathlib.Path:
        html = page.evaluate("o => F2T.Exporter.buildStandaloneHtml(F2T._studio.editor.project, o).html", options)
        path = self.dir / name
        path.write_text(html, encoding="utf-8")
        return path

    def connect_studio(self, page, ha: FakeHA, token: str = TOKEN) -> None:
        page.click(".drawer-tab[data-dtab=ha]")
        page.fill("#haUrlInput", f"http://127.0.0.1:{ha.port}")
        page.fill("#haTokenInput", token)
        page.click("#haConnectBtn")
        page.wait_for_timeout(400)

    def import_blueprint(self, page, project) -> None:
        path = self.dir / "in.f2t.json"
        path.write_text(json.dumps({"project": project}), encoding="utf-8")
        page.set_input_files("#blueprintFileInput", str(path))
        page.wait_for_timeout(200)

    def replay(self, page, history, entity: str, *minutes: int) -> list:
        page.evaluate("h => { F2T.Pro.loadTimelineData(h); }", history)
        return page.evaluate(
            """([id, ms]) => ms.map(m => { F2T.Pro.setTimelineMinute(m);
                const e = F2T._studio.renderer.state.entities[id]; return e ? (e.value ?? e.state) : null; })""",
            [entity, list(minutes)],
        )

    def test_every_blueprint_loads_offline_and_exports_without_token(self) -> None:
        page = self.open()
        files = sorted((self.dir / "zip" / "blueprints").glob("*.f2t.json"))
        self.assertEqual(len(files), 12)
        ha = self.fake_ha()
        self.connect_studio(page, ha)
        for f in files:
            page.set_input_files("#blueprintFileInput", str(f))
            page.wait_for_timeout(80)
            self.assertEqual(page.inner_text("#hudRooms"), str(len(json.loads(f.read_text("utf-8"))["project"]["rooms"])))
        for options in ({}, KIOSK):
            html = self.export(page, "x.html", options).read_text("utf-8")
            self.assertNotIn(TOKEN, html)
            self.assertNotIn(str(ha.port), html)
            self.assertLess(len(html), 130_000)
        self.assertNotIn(TOKEN, page.evaluate("F2T.Exporter.exportProjectJson(F2T._studio.editor.project)"))
        self.assertEqual((self.errors, self.outside), ([], []))

    def test_wall_tablet_reconnects_and_never_shows_old_values_as_live(self) -> None:
        self.export(self.open(), "kiosk.html", {"kiosk": True})
        ha = self.fake_ha()
        page = self.open(f"http://127.0.0.1:{ha.port}/local/kiosk.html")
        self.assertEqual(page.inner_text("#modeTxt"), "Demo")
        page.click("#haBtn")
        self.assertEqual(page.input_value("#haUrl"), f"http://127.0.0.1:{ha.port}")
        page.fill("#haTok", TOKEN)
        page.click("#haConn")
        page.wait_for_function("modeTxt.textContent === 'Live'")
        page.wait_for_function(f"Object.keys({DASH}.ha.state.entities).length > 10")
        self.assertFalse(page.evaluate(f"{DASH}.ha.state.person.active"), "the simulated person must not appear live")

        ha.refuse = True
        ha.drop()
        page.wait_for_function("modeTxt.textContent === 'Offline'")
        ha.change("light.kitchen", "off")
        ha.refuse = False
        page.wait_for_function("modeTxt.textContent === 'Live'", timeout=8000)
        page.wait_for_function(f"({DASH}.ha.state.entities['light.kitchen'] || {{}}).state === 'off'")

        page.reload()  # a tablet that restarts goes live again by itself
        page.wait_for_function("modeTxt.textContent === 'Live'")
        page.click("#haBtn")
        page.click("#haForget")
        self.assertNotIn(TOKEN, page.evaluate("JSON.stringify(localStorage)"))
        page.reload()
        page.wait_for_timeout(300)
        self.assertEqual(page.inner_text("#modeTxt"), "Demo")
        self.assertEqual({m["type"] for m in ha.received}, {"auth", "get_config", "get_states", "subscribe_events"})

    def test_wrong_token_is_reported_and_not_retried(self) -> None:
        ha = self.fake_ha()
        page = self.open()
        self.connect_studio(page, ha, "wrong")
        self.assertIn("authentication failed", page.inner_text("#haStatusTitle"))
        page.wait_for_timeout(1500)
        self.assertEqual(len(ha.received), 1, "Home Assistant bans an address after repeated failures")

    def test_https_dashboard_gets_the_https_address(self) -> None:
        body = self.export(self.open(), "k.html", {}).read_text("utf-8")
        page = self.open("https://ha.example.test/local/k.html",
                         before=lambda p: p.route("https://ha.example.test/**", lambda r: r.fulfill(body=body, content_type="text/html")))
        page.click("#haBtn")
        self.assertEqual(page.input_value("#haUrl"), "https://ha.example.test")
        page.fill("#haUrl", "http://homeassistant.local:8123")
        page.fill("#haTok", TOKEN)
        page.click("#haConn")
        page.wait_for_function("haStat.textContent.includes('https')")

    def test_fahrenheit_home_is_shown_on_the_celsius_scale(self) -> None:
        states = [
            {"entity_id": "climate.living", "state": "heat", "attributes": {"current_temperature": 68, "temperature": 71.6}},
            {"entity_id": "sensor.t", "state": "50", "attributes": {"unit_of_measurement": "°F", "device_class": "temperature"}},
        ]
        page = self.open()
        self.connect_studio(page, self.fake_ha(states, config={"unit_system": {"temperature": "°F"}}))
        self.assertEqual(
            page.evaluate("(e => [e['climate.living'].current_temp, e['climate.living'].target_temp, e['sensor.t'].value])(F2T._studio.ha.state.entities)"),
            [20, 22, 10])

    def test_clear_removes_every_copy_of_the_token(self) -> None:
        page = self.open()
        self.connect_studio(page, self.fake_ha())
        self.assertIn(TOKEN, page.evaluate("JSON.stringify(localStorage)"))
        page.click("#clearHaTokenBtn")
        self.assertNotIn(TOKEN, page.evaluate("JSON.stringify(localStorage)"))

    def test_autocomplete_offers_the_real_entities_even_with_2000(self) -> None:
        states = [{"entity_id": f"sensor.gerat_{i}", "state": "unavailable", "attributes": {"friendly_name": f"Gerät {i}"}} for i in range(2000)]
        page = self.open()
        self.connect_studio(page, self.fake_ha(states + self.states))
        ids = page.eval_on_selector_all("#haEntitiesList option", "e => e.map(o => o.value)")
        self.assertEqual(len(ids), 2042)
        self.assertIn("light.living", ids)
        self.assertIn("2042", page.inner_text("#haEntityBadge"))

    def test_replay_does_not_break_the_live_connection(self) -> None:
        ha = self.fake_ha()
        page = self.open()
        page.click(".drawer-tab[data-dtab=ha]")
        page.check("#haAllowControl")
        self.connect_studio(page, ha)
        page.evaluate("F2T.Pro.loadTimelineData('builtin')")
        page.evaluate("F2T._studio.ha.toggleRoomLight(F2T._studio.editor.project, 'living')")
        page.evaluate("F2T.Pro.showTimelineBar(false)")
        ha.change("light.bath", "on", brightness=77)
        page.wait_for_timeout(200)
        self.assertEqual(page.evaluate("[F2T._studio.ha.state.mode, F2T._studio.renderer.state.entities['light.bath'].brightness]"), ["ha", 77])
        self.assertNotIn("call_service", [m["type"] for m in ha.received], "a click in the past must not switch a real light")

    def test_imported_history_never_contains_simulated_values(self) -> None:
        page = self.open()
        csv = ("entity_id,state,last_changed\nsensor.living_temp,19.0,2026-01-15T05:00:00\n"
               "sensor.living_temp,unavailable,2026-01-15T11:00:00\nsensor.living_temp,23.5,2026-01-15T17:00:00\n")
        self.assertEqual(self.replay(page, csv, "sensor.living_temp", 0, 360, 720, 1080), [None, 19, "unavailable", 23.5])
        self.assertEqual(self.replay(page, csv, "light.kitchen", 1200), [None])
        self.assertFalse(page.evaluate("F2T._studio.renderer.state.person.active"))
        self.assertEqual(self.errors, [])

    def test_history_as_home_assistant_writes_it(self) -> None:
        page = self.open()
        # minimal_response: only the first record names the entity; times are UTC (Berlin is +1 h in January)
        history = json.dumps([[
            {"entity_id": "sensor.living_temp", "state": "11", "last_changed": "2026-01-14T17:00:00+00:00", "attributes": {}},
            {"state": "25", "last_changed": "2026-01-15T10:00:00+00:00"},
            {"state": "26", "last_changed": "2026-01-15T17:00:00+00:00"},
        ]])
        self.assertEqual(self.replay(page, history, "sensor.living_temp", 17 * 60, 18 * 60, 19 * 60, 10 * 60 + 45, 11 * 60), [25, 26, 11, 11, 25])
        quoted = 'entity_id,state,last_changed\nmedia_player.a,"Rock, ""Pop""",2026-01-15T05:00:00'
        self.assertEqual(self.replay(page, quoted, "media_player.a", 720), ['Rock, "Pop"'])

    def test_unusable_history_is_refused(self) -> None:
        page = self.open()
        page.click("#proToolsBtn")
        page.click('[data-ptab="timeline"]')
        for text in ("", "[{", "a,b\n1,2", "entity_id,state,last_changed\nlight.living,on,yesterday"):
            path = self.dir / "h.csv"
            path.write_text(text, encoding="utf-8")
            page.set_input_files("#proHistFileInput", str(path))
            page.wait_for_timeout(100)
            self.assertIn("error", page.inner_text("#proTimelineStatus"), repr(text))

    def test_auto_mapper_gives_each_room_its_own_entities(self) -> None:
        page = self.open()
        rooms = {"Gästezimmer": "gastezimmer", "Küche": "kuche", "Kinderzimmer": "kinderzimmer", "Schlafzimmer": "schlafzimmer",
                 "Wohnzimmer": "wohnzimmer", "Büro": "buro", "Bad": "bad", "Flur": "flur", "Garage": "garage"}
        # Home Assistant writes "Küche" as kuche; a new room keeps the kind "living" until it is changed
        project = {"rooms": [{"id": f"room_{i}x", "name": n, "kind": "living", "poly": SQUARE, "entities": {}} for i, n in enumerate(rooms)]}
        states = [{"entity_id": f"light.{slug}_decke", "attributes": {"friendly_name": f"{name} Decke"}} for name, slug in reversed(rooms.items())]
        states += [{"entity_id": "light.gartenhaus", "attributes": {}}]
        found = page.evaluate("([s, p]) => Object.fromEntries(F2T.Pro.autoMapEntities(s, p).mappings.map(m => [m.targetLabel, m.proposedEntity]))", [states, project])
        self.assertEqual(found, {name: f"light.{slug}_decke" for name, slug in rooms.items()})

    def test_ceiling_lamp_is_not_a_deck(self) -> None:
        page = self.open()
        project = {"rooms": [{"id": "b", "name": "Balcony", "kind": "balcony", "poly": SQUARE, "entities": {}}]}
        states = [{"entity_id": "light.kuche_decke", "attributes": {"friendly_name": "Küche Decke"}}]
        self.assertEqual(page.evaluate("([s, p]) => F2T.Pro.autoMapEntities(s, p).mappings", [states, project]), [])

    def test_hostile_blueprint_runs_nothing_and_loads_nothing(self) -> None:
        img = '<img src=x onerror="window.PWN=1">'
        quote = "'\"></option></script><script>window.PWN=2</script>"
        page = self.open()
        self.import_blueprint(page, {
            "id": quote, "name": quote + img, "subtitle": img,
            "rooms": [{"id": quote, "name": img, "kind": img, "poly": SQUARE, "floor_z": img,
                       "color": "red;background:url(https://evil.example/leak)", "entities": {"light": quote, "climate": 5, "temp": {}}}],
            "devices": [{"id": img, "kind": img, "label": img, "entity": 5}, {"kind": "sensor", "entity": 7}],
            "props": [{"id": img, "kind": img, "label": img, "x": img, "color": img}],
        })
        self.assertEqual(page.inner_text("#hudRooms"), "1")
        for button in page.locator("#roomQuickList button, #deviceQuickList button").all():
            button.click()
        evil = [{"entity_id": "light.kitchen" + img, "state": img, "attributes": {"friendly_name": quote + " Kitchen " + img}}]
        page.evaluate("e => F2T.Pro.autoMapEntities(e, F2T.PRESETS[0])", evil)
        dash = self.export(page, "evil.html", KIOSK)
        self.assertEqual((page.evaluate("window.PWN"), self.errors, self.outside), (None, [], []))
        out = self.open(dash.as_uri() + "?theme=%22%3E&xray=%3Cimg%3E&ha_url=%22%3E%3Cimg%20src=x%20onerror=PWN=3%3E")
        self.assertEqual((out.evaluate("window.PWN"), self.errors, self.outside), (None, [], []))

    def test_damaged_blueprint_leaves_the_open_plan_alone(self) -> None:
        page = self.open()
        for project in ({"rooms": [None]}, {"rooms": [{"name": "A"}]}, {"rooms": [{"poly": [["a", None], 5, None]}]}):
            self.import_blueprint(page, project)
            self.assertIn("Import failed", page.inner_text("#toast"))
            self.assertEqual(page.inner_text("#hudRooms"), "7")
        self.assertEqual(self.errors, [])

    def test_yaml_survives_a_colon_in_the_name_and_has_a_working_sidebar_recipe(self) -> None:
        page = self.open()
        y = page.evaluate("F2T.Exporter.buildLovelaceYaml('a.html', {name: 'Home: \"Müller\" #1\\nurl: http://evil'})")
        title = y["cardYaml"].splitlines()[1]
        self.assertEqual(json.loads(title.removeprefix("title: ")), 'Home: "Müller" #1 url: http://evil')
        # panel_custom needs a JavaScript panel (js_url or module_url), which an HTML page is not
        self.assertNotIn("panel_custom", y["panelYaml"])
        self.assertIn("type: panel", y["panelYaml"])

    def test_furniture_is_at_the_same_place_in_2d_and_3d(self) -> None:
        page = self.open()
        # 3D draws a prop from its corner x, y to x + w, y + d
        hits = page.evaluate("""() => { const e = F2T._studio.editor, p = e.project;
            p.devices = []; p.props = [{id: 'sofa', kind: 'furniture', x: 1, y: 1, w: 2, d: 1, h: 1}]; e.person = {x: -9, y: -9};
            return [[1.2, 1.2], [2.8, 1.8], [0.5, 0.8]].map(([x, y]) => { const s = e.worldToScreen(x, y), h = e._hitTest(s.x, s.y); return !!h && h.kind === 'prop'; }); }""")
        self.assertEqual(hits, [True, True, False])
        at = page.evaluate("(() => { const e = F2T._studio.editor, b = e.canvas.getBoundingClientRect(), s = e.worldToScreen(2.5, 1.5); return [b.left + s.x, b.top + s.y, e.scale]; })()")
        page.mouse.move(at[0], at[1])
        page.mouse.down()
        page.mouse.move(at[0] + at[2], at[1], steps=4)
        page.mouse.up()
        self.assertEqual(page.evaluate("(p => [p.x, p.y])(F2T._studio.editor.project.props[0])"), [2, 1])

    def test_corner_can_be_dragged_with_a_finger(self) -> None:
        page = self.open(viewport={"width": 1280, "height": 800}, has_touch=True, is_mobile=True)
        x, y = page.evaluate("""() => { const e = F2T._studio.editor, r = e.project.rooms[0], b = e.canvas.getBoundingClientRect();
            e.setSelected({type: 'room', id: r.id}); const s = e.worldToScreen(...r.poly[0]); return [b.left + s.x, b.top + s.y]; }""")
        cdp = page.context.new_cdp_session(page)
        send = lambda kind, *pts: cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [{"x": a, "y": b} for a, b in pts]})
        send("touchStart", (x, y))
        for i in range(1, 21):
            send("touchMove", (x - 3 * i, y - 2 * i))
            page.wait_for_timeout(16)
        send("touchEnd")
        page.wait_for_timeout(80)
        poly, scale, stuck = page.evaluate("(e => [e.project.rooms[0].poly[0], e.scale, !!e.drag])(F2T._studio.editor)")
        self.assertAlmostEqual(poly[0], -60 / scale, delta=0.15)
        self.assertAlmostEqual(poly[1], -40 / scale, delta=0.15)
        self.assertFalse(stuck)

    def test_kiosk_dims_at_night_and_the_waking_tap_switches_nothing(self) -> None:
        dash = self.export(self.open(), "night.html", KIOSK)
        at = lambda d, h, m: datetime.datetime(2026, 1, d, h, m)
        page = self.open(dash.as_uri(), before=lambda p: p.clock.install(time=at(15, 12, 0)), has_touch=True,
                         viewport={"width": 1280, "height": 800})
        page.clock.run_for(300)
        dimmed = lambda: page.evaluate(f"{DASH}.isNightDimmed()")
        for when, expected in ((at(15, 21, 59), False), (at(15, 22, 1), True), (at(16, 6, 59), True), (at(16, 7, 1), False), (at(16, 23, 0), True)):
            page.clock.set_fixed_time(when)
            page.clock.fast_forward(61_000)
            self.assertEqual(dimmed(), expected, when)
        x, y = page.evaluate(f"(() => {{ const p = {DASH}.renderer._hitPolys.at(-1).pts; return [0, 1].map(i => p.reduce((s, a) => s + (i ? a.y : a.x), 0) / p.length); }})()")
        lights = lambda: page.evaluate(f"{DASH}.getMetrics().lightsOn")
        before = lights()
        page.touchscreen.tap(x, y)
        page.clock.run_for(50)
        self.assertEqual((dimmed(), lights()), (False, before))
        page.clock.set_fixed_time(at(16, 23, 0) + datetime.timedelta(seconds=5))
        page.touchscreen.tap(x, y)
        page.clock.run_for(50)
        self.assertNotEqual(lights(), before)

    def test_export_button_is_on_screen_at_tablet_and_laptop_sizes(self) -> None:
        page = self.open()
        for width in (1440, 1366, 1280, 1180, 1024, 820, 768):
            page.set_viewport_size({"width": width, "height": 800})
            page.wait_for_timeout(80)
            self.assertLessEqual(page.evaluate("openExportBtn.getBoundingClientRect().right"), width, width)

    def test_blueprint_dropped_anywhere_opens_and_work_is_not_lost_silently(self) -> None:
        page = self.open()
        text = (self.dir / "zip" / "blueprints" / "02-urban-micro-studio.f2t.json").read_text("utf-8")
        drop = """t => { const d = new DataTransfer(); d.items.add(new File([t], 'a.f2t.json', {type: 'application/json'}));
            const e = new DragEvent('drop', {dataTransfer: d, bubbles: true, cancelable: true});
            document.getElementById('canvas3d').dispatchEvent(e); return e.defaultPrevented; }"""
        self.assertTrue(page.evaluate(drop, text), "the browser would leave the studio and show the file")
        page.wait_for_timeout(200)
        self.assertEqual(page.inner_text("#hudRooms"), "4")
        leave = "() => { const e = new Event('beforeunload', {cancelable: true}); window.dispatchEvent(e); return e.defaultPrevented; }"
        self.assertFalse(page.evaluate(leave))
        page.click("#roomQuickList button")
        page.fill("#insRoomName", "Küche")
        self.assertTrue(page.evaluate(leave))

    def test_blank_plan_and_all_room_kinds(self) -> None:
        page = self.open()
        page.click("#roomQuickList button >> text=Dining")
        self.assertEqual(page.input_value("#insRoomKind"), "dining")
        page.select_option("#presetSelect", label="Blank Plan — start here to trace your own home")
        page.wait_for_timeout(100)
        self.assertEqual(page.inner_text("#hudRooms"), "0")
        self.export(page, "blank.html", {})
        self.assertEqual(self.errors, [])


    def test_calibrate_button_is_free_after_a_floorplan_image_is_loaded(self) -> None:
        page = self.open()
        png = self.dir / "plan.png"
        page.locator("#canvas3d").screenshot(path=str(png))
        page.set_input_files("#floorplanFileInput", str(png))
        page.wait_for_selector("#underlayBar.visible")
        for width in (1440, 1920, 1180):
            page.set_viewport_size({"width": width, "height": 900})
            page.click('.tool-btn[data-tool="calibrate"]', timeout=2000)
        box = page.locator("#canvas2d").bounding_box()
        for dx in (120, 220):
            page.mouse.click(box["x"] + dx, box["y"] + 330)
        before = page.evaluate("F2T._studio.editor.underlay.metersPerPx")
        page.fill("#calibMetersInput", str(float(page.input_value("#calibMetersInput")) * 2))
        page.click("#calibApplyBtn")
        self.assertAlmostEqual(page.evaluate("F2T._studio.editor.underlay.metersPerPx") / before, 2, delta=0.1)


if __name__ == "__main__":
    unittest.main()
