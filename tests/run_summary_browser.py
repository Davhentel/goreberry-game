"""Exact-engine run summary checks (run with Vite dev)."""

import os
import shutil
from playwright.sync_api import sync_playwright


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=os.getenv("CHROMIUM_PATH") or shutil.which("chromium")
        )
        page = browser.new_page(viewport={"width": 1024, "height": 650})
        page.goto(os.getenv("URL", "http://127.0.0.1:4173/goreberry-game/"))
        result = page.evaluate(
            """async () => {
            const base = location.pathname.replace(/\\/?$/, '/');
            const { Room } = await import(base + 'src/engine/Room.ts');
            const { SkillSystem } = await import(base + 'src/engine/SkillSystem.ts');
            const { createFoe } = await import(base + 'src/engine/Enemies.ts');
            const { enemies } = await import(base + 'src/data/enemies.ts');
            const store = await import(base + 'src/store/gameStore.ts');
            const canvas = document.createElement('canvas');
            canvas.style.cssText = 'width:1000px;height:640px';
            document.body.appendChild(canvas);
            const cheats = { god: false, kill: false, speed: 1 };
            const expect = (ok, message) => { if (!ok) throw new Error(message); };
            const create = () => {
              const profileId = store.getState().profile;
              const room = new Room(canvas, () => cheats, () => {}, () => {},
                new SkillSystem(Math.random, profileId), { profileId, level: 1, mode: 'campaign', trial: { day: 1, world: 0, mutator: 0 } });
              room.loop.stop();
              room.cooldown = 1000;
              room.arena.clock = 1000;
              room.gear.loadout.effects.guard = 0;
              room.hero.evasion = 0;
              return room;
            };
            const room = create();
            const spawn = rank => {
              const index = enemies.findIndex(e => e.rank === rank);
              const f = createFoe(index, room.foes.length, {x:400,y:400}, room.room, 1, false);
              f.hp = f.max = 100;
              f.shield = 0;
              room.foes.push(f);
              return f;
            };
            const totalPerHit = [0.025, 0.125, 0.345];
            for (const [gore, rank] of ['normal', 'mini', 'boss'].entries()) {
              await store.update(s => { s.settings.gore = gore; });
              const foe = spawn(rank);
              cheats.kill = true;
              room.hit(foe, 100, false, 'Próba');
              room.hit(foe, 100, false, 'Próba');
              expect(Math.abs(room.stats.blood - totalPerHit[gore]) < 1e-10,
                'Nem az eseményenkénti beállítás szerint számolódott a vér.');
              expect(room.hud.kills === gore + 1 && room.stats.kills === gore + 1,
                'A HUD és a jelentés összesítése nem egyezik.');
            }
            room.detonate(spawn('normal'));
            expect(Math.abs(room.stats.blood - 0.565) < 1e-10 &&
              room.stats.total === 300 && room.stats.kills === 3 &&
              room.stats.minis === 1 && room.stats.bosses === 1,
              'A természetes robbanás ne növelje a játékos sebzését/öléseit.');
            // Serve the fixture via Vite so these bare imports use the same React instance as the game.
            const { mount } = await import(base + 'tests/run-summary-fixture.tsx');
            mount(room.stats);
            return true;
            }"""
        )
        assert result
        checks = {
            "Legyőzött ellenfél összesen": "3",
            "Legyőzött kisfőellenfelek": "1",
            "Legyőzött főellenfelek": "1",
            "Kifolyt vér": "0,57 l",
        }
        page.locator(".run-summary").wait_for()
        for label, value in checks.items():
            shown = page.locator(".run-summary-metric").filter(has_text=label).locator("dd")
            assert shown.inner_text() == value, (label, shown.inner_text(), value)
        print("Futameredmény: ellenféltípusonként és eseményenként helyes, a felületen is.")
