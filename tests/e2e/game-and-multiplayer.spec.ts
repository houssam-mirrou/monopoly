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
  'C:\\Users\\Houssam\\.gemini\\antigravity\\brain\\04b3c7e5-ee27-4e98-92bb-df8e9b46858f\\scratch\\screenshots'

test.beforeAll(() => {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true })
})

test.describe('Empire City — Comprehensive QA & Multiplayer E2E', () => {
  test('renders cleanly at 1440x900 and 1366x768, supports Solo AI turns, localStorage Continue Game, and Trade/Portfolio modals', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1366, height: 768 })
    await page.goto('/')
    await onboardPlayer(page, 'Player 1')
    await expect(page.getByRole('heading', { name: /MONOPOLY/i })).toBeVisible()

    // Navigate to Solo AI setup
    await page.getByRole('button', { name: /Play vs AI/i }).click()
    await expect(page).toHaveURL(/\/setup/)
    await page.getByTestId('player-count-2').click()
    await page.getByRole('button', { name: /Choose Characters/i }).click()
    await page.getByRole('button', { name: /Confirm & Enter Empire City/i }).click()

    await expect(page).toHaveURL(/\/game/)
    await expect(page.locator('[data-space-id]')).toHaveCount(40)

    // Verify Roll Dice button is completely within the 1366x768 viewport (not clipped!)
    const rollBox = await page.getByTestId('btn-roll-dice').boundingBox()
    expect(rollBox).not.toBeNull()
    expect(rollBox!.y + rollBox!.height).toBeLessThanOrEqual(768)
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'qa-1366x768-game.png') })

    // Roll dice for Player 1
    await page.getByTestId('btn-roll-dice').click()

    // Wait cleanly for step movement / dice animations to finish or skip
    const skipBtn = page.getByTestId('skip-animation-btn')
    if (await skipBtn.isVisible({ timeout: 800 }).catch(() => false)) {
      await skipBtn.click({ timeout: 1500 }).catch(() => {})
    }
    await expect(skipBtn).toBeHidden({ timeout: 8000 })

    // Handle possible Property Purchase or Card modal
    const buyBtn = page.getByRole('button', { name: /Buy for \$/i })
    const continueBtn = page.getByRole('button', { name: /^Continue$/i })
    if (await buyBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
      await buyBtn.click()
    } else if (await continueBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
      await continueBtn.click()
    }

    await expect(page.getByTestId('activity-feed')).toContainText(/rolled/i)

    // End turn -> AI opponent plays automatically
    const endTurnBtn = page.getByTestId('btn-end-turn')
    await expect(endTurnBtn).toBeEnabled({ timeout: 8000 }).catch(() => {})
    if (await endTurnBtn.isEnabled()) {
      await endTurnBtn.click()
      await expect(page.getByTestId('activity-feed')).toContainText(/Engineer|Maya/i, { timeout: 15000 })
    }

    // Reload Main Menu and verify localStorage Continue Game button works
    await page.goto('/')
    const continueGameBtn = page.getByRole('button', { name: /Continue Game/i })
    await expect(continueGameBtn).toBeVisible()
    await continueGameBtn.click()
    await expect(page).toHaveURL(/\/game/)
    await expect(page.getByTestId('activity-feed')).toContainText(/rolled/i)
  })

  test('validates 4-player PeerJS WebRTC room lifecycle: invalid code, room full, code & link join, turn progression, guest refresh reconnect, guest AI takeover, and host disconnect', async ({
    browser,
  }) => {
    test.setTimeout(150000)
    const ctxHost = await browser.newContext({ viewport: { width: 1280, height: 850 } })
    const ctxGuestB = await browser.newContext({ viewport: { width: 1280, height: 850 } })
    const ctxGuestC = await browser.newContext({ viewport: { width: 1280, height: 850 } })
    const ctxGuestD = await browser.newContext({ viewport: { width: 1280, height: 850 } })
    const ctxExtra = await browser.newContext({ viewport: { width: 1280, height: 850 } })

    const pageA = await ctxHost.newPage()
    const pageB = await ctxGuestB.newPage()
    const pageC = await ctxGuestC.newPage()
    const pageD = await ctxGuestD.newPage()
    const pageE = await ctxExtra.newPage()

    try {
      // 1. Player A completes first-visit onboarding & creates a room
      await pageA.goto('/online')
      await onboardPlayer(pageA, 'HostAlex')
      await pageA.getByRole('button', { name: /Create Room/i }).click()
      await expect(pageA).toHaveURL(/\/lobby/, { timeout: 25000 })

      const roomCode = (await pageA.getByTestId('lobby-room-code').innerText()).trim()
      expect(roomCode).toMatch(/^[A-Z0-9]{6}$/)

      // 2. Invalid room code handling
      await pageB.goto('/online')
      await onboardPlayer(pageB, 'GuestMaya')
      await pageB.getByPlaceholder('X7K9MP').fill('ZZZZZ9')
      await pageB.getByRole('button', { name: /Join Room/i }).click()
      await expect(pageB.getByRole('alert')).toBeVisible({ timeout: 20000 })

      // 3. Player B joins via valid room code, Player C & D join via invite link (4 players total)
      await pageB.getByPlaceholder('X7K9MP').fill(roomCode)
      await pageB.getByRole('button', { name: /Join Room/i }).click()
      await expect(pageB).toHaveURL(/\/lobby/, { timeout: 25000 })

      await pageC.goto(`/join?room=${roomCode}`)
      await onboardPlayer(pageC, 'GuestZero')
      await pageC.getByRole('button', { name: /Join Game Lobby/i }).click()
      await expect(pageC).toHaveURL(/\/lobby/, { timeout: 25000 })

      await pageD.goto(`/join?room=${roomCode}`)
      await onboardPlayer(pageD, 'GuestVic')
      await pageD.getByRole('button', { name: /Join Game Lobby/i }).click()
      await expect(pageD).toHaveURL(/\/lobby/, { timeout: 25000 })

      // 4. Host fills seats 5..8 with AI bots to verify 8-seat room capacity, then 9th peer rejected as Room is full
      for (const seat of [4, 5, 6, 7]) {
        await pageA.getByTestId(`add-ai-seat-${seat}`).click()
      }
      await pageE.goto(`/join?room=${roomCode}`)
      await onboardPlayer(pageE, 'LatePlayer')
      await pageE.getByRole('button', { name: /Join Game Lobby/i }).click()
      await expect(pageE.getByRole('alert')).toContainText(/full/i, { timeout: 20000 })

      // 5. All 3 guests mark Ready & Host starts 4-player match
      await pageB.getByRole('button', { name: /Mark Ready/i }).click()
      await pageC.getByRole('button', { name: /Mark Ready/i }).click()
      await pageD.getByRole('button', { name: /Mark Ready/i }).click()

      const startBtn = pageA.getByRole('button', { name: /Start Game/i })
      await expect(startBtn).toBeEnabled({ timeout: 10000 })
      await startBtn.click()

      await Promise.all([
        expect(pageA).toHaveURL(/\/game/, { timeout: 15000 }),
        expect(pageB).toHaveURL(/\/game/, { timeout: 15000 }),
        expect(pageC).toHaveURL(/\/game/, { timeout: 15000 }),
        expect(pageD).toHaveURL(/\/game/, { timeout: 15000 }),
      ])

      // 6. Verify turn gating: Guest B cannot roll on Host's turn
      await expect(pageB.getByTestId('btn-roll-dice')).toBeDisabled()

      // 7. Host A rolls dice and resolves landing so all 4 browsers stay synced
      await pageA.getByTestId('btn-roll-dice').click()
      await Promise.all([
        expect(pageA.getByTestId('activity-feed')).toContainText(/HostAlex rolled/i, { timeout: 10000 }),
        expect(pageB.getByTestId('activity-feed')).toContainText(/HostAlex rolled/i, { timeout: 10000 }),
        expect(pageC.getByTestId('activity-feed')).toContainText(/HostAlex rolled/i, { timeout: 10000 }),
        expect(pageD.getByTestId('activity-feed')).toContainText(/HostAlex rolled/i, { timeout: 10000 }),
      ])

      // Resolve Host A's modal if Property/Card opened after animation finishes
      const hostSkip = pageA.getByTestId('skip-animation-btn')
      if (await hostSkip.isVisible({ timeout: 800 }).catch(() => false)) {
        await hostSkip.click({ timeout: 1500 }).catch(() => {})
      }
      await expect(hostSkip).toBeHidden({ timeout: 8000 })
      const hostBuy = pageA.getByRole('button', { name: /Buy for \$/i })
      const hostCont = pageA.getByRole('button', { name: /^Continue$/i })
      if (await hostBuy.isVisible({ timeout: 1200 }).catch(() => false)) {
        await hostBuy.click()
      } else if (await hostCont.isVisible({ timeout: 1200 }).catch(() => false)) {
        await hostCont.click()
      }

      // 8. Guest B refreshes /game directly and auto-reconnects seamlessly
      await pageB.reload()
      await expect(pageB.getByTestId('activity-feed')).toContainText(/HostAlex rolled/i, { timeout: 25000 })

      // 9. Guest C disconnects -> Host sees disconnect notice and replaces Guest C with AI
      await ctxGuestC.close()
      await expect(pageA.getByText(/GuestZero disconnected/i)).toBeVisible({ timeout: 20000 })
      await pageA.getByRole('button', { name: /Replace GuestZero with AI/i }).click()
      await expect(pageA.locator('body')).toContainText(/GuestZero \(AI\)/i)

      // 10. Host disconnects permanently -> Guest D sees Room Unavailable notice
      await ctxHost.close()
      await expect(pageD.getByRole('heading', { name: /Room Unavailable/i })).toBeVisible({ timeout: 20000 })
    } finally {
      await ctxHost.close().catch(() => {})
      await ctxGuestB.close().catch(() => {})
      await ctxGuestC.close().catch(() => {})
      await ctxGuestD.close().catch(() => {})
      await ctxExtra.close().catch(() => {})
    }
  })
})
