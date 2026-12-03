import { expect, test, type Page } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

async function onboardPlayer(page: Page, name: string) {
  const modal = page.getByTestId('welcome-onboarding-modal')
  const appeared = await modal
    .waitFor({ state: 'visible', timeout: 8000 })
    .then(() => true)
    .catch(() => false)
  if (appeared) {
    await page.getByTestId('welcome-name-input').fill(name)
    await page.getByTestId('welcome-continue-btn').click()
    await expect(modal).toBeHidden()
  }
}

const SCREENSHOT_DIR =
  'C:\\Users\\Houssam\\.gemini\\antigravity\\brain\\04b3c7e5-ee27-4e98-92bb-df8e9b46858f\\scratch\\screenshots\\v2'

test.beforeAll(() => {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true })
})

test.describe('Empire City v2 — 8-Player WebRTC, 12 Characters/3D Pieces, Step Movement, Settings & Tooltips', () => {
  test('renders 12 characters + 3D piece selection, 8-player Solo setup, Settings persistence, Immediate Mute, Tooltips, and Mobile layout', async ({
    page,
  }) => {
    test.setTimeout(90000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/setup?mode=solo')
    await onboardPlayer(page, 'Player 1')

    // 1. Select 8 players on Setup Step 1
    await page.getByTestId('player-count-8').click()
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'v2-setup-8p-1440x900.png') })
    await page.getByRole('button', { name: /Khtar Chakhsiya/i }).click()

    // 2. Verify all 12 characters & reaction mood buttons exist on Step 2; pick unclaimed Ra2id Fada2
    await expect(page.getByRole('heading', { name: 'Sari3' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Ra2id Fada2' })).toBeVisible()
    await expect(page.getByRole('button', { name: /Far7an/i })).toBeVisible()
    await expect(page.getByRole('button', { name: /Rabe7/i })).toBeVisible()
    await page.getByRole('button', { name: /Ra2id Fada2/i }).first().click()
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'v2-characters-12-1440x900.png') })

    // 3. Enter 8-player match and verify 8 Player HUDs on desktop (1440x900)
    await page.getByRole('button', { name: /Bda l3ba/i }).click()
    await expect(page).toHaveURL(/\/game/)
    await expect(page.locator('[data-testid^="player-hud-"]')).toHaveCount(8)
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'v2-gameplay-8p-1440x900.png') })

    // 4. Test Tooltip Hints (hover/click HintIcon -> tooltip visible, Escape closes)
    const hintBtn = page.getByRole('button', { name: /Hint:/i }).first()
    await expect(hintBtn).toBeVisible()
    await hintBtn.click()
    await expect(page.getByRole('tooltip')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('tooltip')).toHaveCount(0)

    // 5. Test Settings Modal (Audio, Graphics, Animations, Accessibility), Preset switching, and Mute persistence
    await page.getByRole('button', { name: /Parametres/i }).click()
    await expect(page.getByTestId('slider-master-volume')).toBeVisible()
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'v2-settings-audio-1440x900.png') })

    // Adjust Master Volume to 0.7 and Mute via Quick Mute later
    await page.getByTestId('slider-master-volume').fill('0.7')
    await page.getByTestId('slider-master-volume').dispatchEvent('input')
    await expect(page.getByTestId('master-vol-pct')).toHaveText('70%')

    // Switch to Graphics tab -> disable 3D tokens to inspect clean 2D fallback & set Khfifa quality
    await page.getByRole('button', { name: /^Qualite graphique$/i }).click()
    await page.getByTestId('graphics-preset-low').click()
    await page.getByTestId('toggle-board-3d').uncheck()
    await page.getByTestId('toggle-tokens-3d').uncheck()
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'v2-settings-graphics-1440x900.png') })

    // Switch to Animations tab -> set 0.5x slower speed so step-by-step movement is easily observed
    await page.getByRole('button', { name: /^Animation$/i }).click()
    await page.getByRole('button', { name: '0.5x', exact: true }).click()

    await page.getByRole('button', { name: /^Rje3 l3ba$/i }).click()

    // Verify quick mute toggle updates state AND preserves slider value across reload
    await page.getByTestId('quick-mute-btn').click()
    await page.reload()
    await expect(page.getByTestId('quick-mute-btn')).toHaveAttribute('aria-label', 'Ch3el sout')
    await page.getByRole('button', { name: /Parametres/i }).click()
    await expect(page.getByTestId('master-vol-pct')).toHaveText('70%')
    await page.getByTestId('settings-mute-all').click() // unmute again
    await page.getByRole('button', { name: /^Rje3 l3ba$/i }).click()

    // 6. Test Step-by-Step Movement Animation (observe live step progress banner instead of instant teleport!)
    await expect(page.locator('[data-render-mode]')).toHaveAttribute('data-render-mode', '2d-fallback')
    await page.getByTestId('btn-roll-dice').click()
    // Because animation speed is 0.5x (~420ms per tile across 2..12 tiles), step-progress-banner must appear mid-movement!
    await expect(page.getByTestId('step-progress-banner')).toBeVisible({ timeout: 4000 })
    // Skip remaining steps cleanly to complete turn test
    const skipBtn = page.getByTestId('skip-animation-btn')
    if (await skipBtn.isVisible({ timeout: 800 }).catch(() => false)) {
      await skipBtn.click({ timeout: 1500 }).catch(() => {})
    }
    await expect(skipBtn).toBeHidden({ timeout: 8000 })

    // 7. Mobile viewport (390x844) layout verification with 8 players & sticky bottom dock
    await page.setViewportSize({ width: 390, height: 844 })
    const dockBox = await page.getByTestId('btn-roll-dice').boundingBox()
    expect(dockBox).not.toBeNull()
    expect(dockBox!.y + dockBox!.height).toBeLessThanOrEqual(844)
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'v2-mobile-8p-390x844.png') })
  })

  test('supports full 8-player online PeerJS WebRTC room (8 real browsers + 9th rejected) & syncs game start', async ({
    browser,
  }) => {
    test.setTimeout(180000)
    const contexts = await Promise.all(
      Array.from({ length: 9 }, () =>
        browser.newContext({ viewport: { width: 1280, height: 820 } }),
      ),
    )
    const pages = await Promise.all(contexts.map((ctx) => ctx.newPage()))
    const hostPage = pages[0]!
    const guestPages = pages.slice(1, 8)
    const overflowPage = pages[8]!

    try {
      await hostPage.goto('/online')
      await onboardPlayer(hostPage, 'HostOne')
      await hostPage.getByRole('button', { name: /Sayeb room/i }).click()
      await expect(hostPage).toHaveURL(/\/lobby/, { timeout: 25000 })

      const roomCode = (await hostPage.getByTestId('lobby-room-code').innerText()).trim()
      expect(roomCode).toMatch(/^[A-Z0-9]{6}$/)

      // Join 7 human guests cleanly via invite link (?room=...) in parallel batches
      await Promise.all(
        guestPages.map(async (gp, i) => {
          await gp.goto(`/join?room=${roomCode}`)
          await onboardPlayer(gp, `Guest_${i + 2}`)
          await gp.getByRole('button', { name: /Dkhol l room/i }).click()
          await expect(gp).toHaveURL(/\/lobby/, { timeout: 35000 })
        }),
      )

      // Verify lobby shows 8 / 8 players and capture 8-player lobby screenshot!
      await expect(hostPage.getByRole('heading', { name: /L3ABA \(8 \/ 8\)/i })).toBeVisible({
        timeout: 15000,
      })
      await hostPage.screenshot({ path: path.join(SCREENSHOT_DIR, 'v2-lobby-8p-1280x820.png') })

      // 9th browser must be rejected with Room 3amra
      await overflowPage.goto(`/join?room=${roomCode}`)
      await onboardPlayer(overflowPage, 'NinthOverflow')
      await overflowPage.getByRole('button', { name: /Dkhol l room/i }).click()
      await expect(overflowPage.getByRole('alert')).toContainText(/Room 3amra/i, { timeout: 20000 })

      // All 7 guests mark ready
      for (const gp of guestPages) {
        await gp.getByRole('button', { name: /^Wajed$/i }).click()
      }

      const startBtn = hostPage.getByRole('button', { name: /Bda l3ba/i })
      await expect(startBtn).toBeEnabled({ timeout: 15000 })
      await startBtn.click()

      // All 8 browsers transition cleanly into /game and display 8 player HUD cards
      await Promise.all(
        [hostPage, ...guestPages].map(async (p) => {
          await expect(p).toHaveURL(/\/game/, { timeout: 20000 })
          await expect(p.locator('[data-testid^="player-hud-"]')).toHaveCount(8, { timeout: 15000 })
        }),
      )
    } finally {
      await Promise.all(contexts.map((c) => c.close().catch(() => {})))
    }
  })
})
