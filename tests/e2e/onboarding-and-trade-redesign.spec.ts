import { expect, test } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

const SCREENSHOT_DIR =
  'C:\\Users\\Houssam\\.gemini\\antigravity\\brain\\04b3c7e5-ee27-4e98-92bb-df8e9b46858f\\scratch\\screenshots\\v3'

test.beforeAll(() => {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true })
})

test.describe('Empire City v3 — First-Visit Name Onboarding, Invite Link Preservation, Duplicate Name Rejection & Collectible Trading Redesign', () => {
  test('enforces mandatory first-visit name validation, persists profile across refresh, supports Edit Profile, and updates main menu welcome', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/')

    const modal = page.getByTestId('welcome-onboarding-modal')
    await expect(modal).toBeVisible()
    await expect(page.getByRole('heading', { name: /Mer7ba bik!/i })).toBeVisible()
    await expect(page.getByText(/Khtar smiytek bach tbda l-imbratoriya dyalek\./i)).toBeVisible()
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'v3-welcome-onboarding-1440x900.png') })

    const continueBtn = page.getByTestId('welcome-continue-btn')
    await expect(continueBtn).toBeDisabled()

    // Reject whitespace & single-character names
    const input = page.getByTestId('welcome-name-input')
    await input.fill('   ')
    await expect(continueBtn).toBeDisabled()
    await expect(page.getByTestId('welcome-name-error')).toBeVisible()

    await input.fill('A')
    await expect(continueBtn).toBeDisabled()
    await expect(page.getByTestId('welcome-name-error')).toContainText(/2 7rouf/i)

    // Accept valid name with Enter key
    await input.fill('Alexander')
    await expect(continueBtn).toBeEnabled()
    await input.press('Enter')

    await expect(modal).toBeHidden()
    await expect(page.getByTestId('main-menu-profile')).toContainText(/Mer7ba bik,\s*Alexander!/i)
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'v3-main-menu-profile-1440x900.png') })

    // Returning visitor after reload skips onboarding and restores profile name
    await page.reload()
    await expect(modal).toHaveCount(0)
    await expect(page.getByTestId('main-menu-profile')).toContainText(/Mer7ba bik,\s*Alexander!/i)

    // Edit profile name outside active match via Edit Profile -> persists after reload
    await page.getByTestId('btn-edit-profile').click()
    await page.getByTestId('settings-profile-name-input').fill('EmpressLex')
    await page.getByTestId('settings-save-name-btn').click()
    await page.getByRole('button', { name: /^Sedd$/i }).last().click()

    await expect(page.getByTestId('main-menu-profile')).toContainText(/Mer7ba bik,\s*EmpressLex!/i)
    await page.reload()
    await expect(page.getByTestId('main-menu-profile')).toContainText(/Mer7ba bik,\s*EmpressLex!/i)
  })

  test('preserves invitation link through first-visit onboarding and enforces case-insensitive duplicate names in multiplayer rooms', async ({
    browser,
  }) => {
    test.setTimeout(90000)
    const hostCtx = await browser.newContext({ viewport: { width: 1280, height: 820 } })
    const guestCtx = await browser.newContext({ viewport: { width: 1280, height: 820 } })
    const hostPage = await hostCtx.newPage()
    const guestPage = await guestCtx.newPage()

    try {
      // 1. Host creates room as Alexander
      await hostPage.goto('/online')
      await expect(hostPage.getByTestId('welcome-onboarding-modal')).toBeVisible()
      await hostPage.getByTestId('welcome-name-input').fill('Alexander')
      await hostPage.getByTestId('welcome-continue-btn').click()
      await expect(hostPage.getByTestId('welcome-onboarding-modal')).toBeHidden()

      await hostPage.getByRole('button', { name: /Sayeb room/i }).click()
      await expect(hostPage).toHaveURL(/\/lobby/, { timeout: 25000 })
      const roomCode = (await hostPage.getByTestId('lobby-room-code').innerText()).trim()

      // 2. First-time guest opens invite link /join?room=CODE -> mandatory Welcome popup preserves room code
      await guestPage.goto(`/join?room=${roomCode}`)
      await expect(guestPage.getByTestId('welcome-onboarding-modal')).toBeVisible()
      // Guest deliberately chooses colliding lowercase "alexander"
      await guestPage.getByTestId('welcome-name-input').fill('alexander')
      await guestPage.getByTestId('welcome-continue-btn').click()
      await expect(guestPage.getByTestId('welcome-onboarding-modal')).toBeHidden()

      // Verify invite room code stayed populated on /join!
      await expect(guestPage.locator('#join-room-code')).toHaveValue(roomCode)

      // Joining with duplicate name must be rejected by Host and offer alternate name input
      await guestPage.getByRole('button', { name: /Dkhol l room/i }).click()
      await expect(guestPage.getByRole('alert')).toContainText(/deja f had room/i, { timeout: 20000 })

      await guestPage.locator('#join-username').fill('LadyScarlet')
      await guestPage.getByRole('button', { name: /Dkhol l room/i }).click()
      await expect(guestPage).toHaveURL(/\/lobby/, { timeout: 25000 })
      await expect(hostPage.locator('body')).toContainText('LadyScarlet')
    } finally {
      await hostCtx.close().catch(() => {})
      await guestCtx.close().catch(() => {})
    }
  })

  test('renders 8-player Two-Sided Collectible Trading Popup with property board colors, cash controls, fairness summary, counteroffer & acceptance', async ({
    page,
  }) => {
    test.setTimeout(90000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/setup?mode=local')

    await page.getByTestId('welcome-name-input').fill('BaronVance')
    await page.getByTestId('welcome-continue-btn').click()

    // Select 8 Human Pass-and-Play players so Player 1 can trade with any of 7 rivals
    await page.getByTestId('player-count-8').click()
    await page.getByRole('button', { name: /Khtar Chakhsiya/i }).click()
    await page.getByRole('button', { name: /Bda l3ba/i }).click()
    await expect(page).toHaveURL(/\/game/)

    // Seed properties across distinct board color groups in localStorage and reload so collectible cards appear richly in TradeModal
    await page.evaluate(() => {
      const raw = window.localStorage.getItem('empire_city_local_save_v2')
      if (!raw) throw new Error('Expected saved game in localStorage')
      const parsed = JSON.parse(raw)
      const players = parsed.state.players
      const p0 = players[0].id
      const p1 = players[1].id
      const p2 = players[2].id
      // p0 owns Brown (#1 Jamaa Lfna) & Crimson Red (#21 Tanger) & Gare (#5 Gare Marrakech)
      parsed.state.properties[1].ownerId = p0
      parsed.state.properties[21].ownerId = p0
      parsed.state.properties[5].ownerId = p0
      // p1 owns Sky Blue (#6 Agadir) & Emerald Green (#31 Palmeraie, mortgaged)
      parsed.state.properties[6].ownerId = p1
      parsed.state.properties[31].ownerId = p1
      parsed.state.properties[31].mortgaged = true
      // p2 owns Pink (#11 Fes)
      parsed.state.properties[11].ownerId = p2
      parsed.state.players[0].jailFreeCards = 1
      window.localStorage.setItem('empire_city_local_save_v2', JSON.stringify(parsed))
    })
    await page.reload()
    await expect(page.locator('[data-testid^="player-hud-"]')).toHaveCount(8)

    // Open Trade Modal
    await page.getByRole('button', { name: /^Tbdal$/i }).click()
    const tradeModal = page.getByTestId('trade-modal')
    await expect(tradeModal).toBeVisible()

    // Verify all 7 rival cards appear (excluding bankrupt & self)
    await expect(page.locator('[data-testid^="trade-partner-card-"]')).toHaveCount(7)

    // Verify miniature collectible property cards show for Left (My Offer: 1, 5, 21) and Right (Their Offer: 6, 31)
    await expect(page.getByTestId('trade-prop-card-1')).toBeVisible()
    await expect(page.getByTestId('trade-prop-card-21')).toBeVisible()
    await expect(page.getByTestId('trade-prop-card-5')).toBeVisible()
    await expect(page.getByTestId('trade-prop-card-6')).toBeVisible()
    await expect(page.getByTestId('trade-prop-card-31')).toBeVisible()
    await expect(page.getByTestId('trade-prop-card-31')).toContainText(/Mrhoun/i)

    // Select properties + quick cash buttons (+100 DH) + verify summary updates cleanly
    await page.getByTestId('trade-prop-card-21').click()
    await page.getByTestId('trade-prop-card-6').click()
    await page.getByTestId('trade-my-offer-panel').getByRole('button', { name: '+100 DH' }).click()
    await expect(page.getByTestId('trade-offer-cash-input')).toHaveValue('100')
    await expect(page.getByTestId('trade-net-cash-diff')).toContainText('-100 DH')

    // Test Hadra binatkom (Private Trading Conversation) with quick phrase & custom Darija text
    const chatPanel = page.getByTestId('trade-chat-panel')
    await expect(chatPanel).toContainText(/Hadra binatkom/i)
    await page.getByTestId('trade-quick-phrases').getByRole('button').first().click()
    await page.getByTestId('trade-chat-input').fill('Zidni 100 DH o ndiro deal!')
    await page.getByTestId('trade-chat-send').click()
    await expect(chatPanel).toContainText('Zidni 100 DH o ndiro deal!')

    // Assert zero $ and zero Arabic script in rendered Trade modal
    const modalText = await tradeModal.innerText()
    expect(modalText).not.toContain('$')
    expect(modalText).not.toMatch(/[\u0600-\u06FF]/)

    // Capture full 1440x900 redesigned Trading Modal screenshot!
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'v3-trade-modal-8p-1440x900.png') })

    // Verify mobile responsiveness of redesigned trading modal & capture mobile screenshot
    await page.setViewportSize({ width: 390, height: 844 })
    await expect(page.getByTestId('trade-btn-send')).toBeVisible()
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'v3-trade-mobile-390x844.png') })

    await page.setViewportSize({ width: 1440, height: 900 })

    // 1. Send Trade Proposal -> Local Pass & Play immediately switches control to Recipient (P2) and displays Pending Incoming Trade Modal!
    await page.getByTestId('trade-btn-send').click()
    await expect(page.getByTestId('trade-status-badge')).toContainText(/Kantsenaw jawab/i)
    await expect(page.getByTestId('trade-btn-accept')).toBeVisible()

    // 2. Recipient clicks Counteroffer -> pre-populated editor opens -> adds +50 DH request and sends Counteroffer back to BaronVance
    await page.getByTestId('trade-btn-counter').click()
    await expect(page.getByTestId('trade-status-badge')).toContainText(/Kat9tere7 3ard akhor/i)
    await page.getByTestId('trade-their-offer-panel').getByRole('button', { name: '+50 DH', exact: true }).click()
    await page.getByTestId('trade-btn-send').click()

    // 3. BaronVance receives "Ja 3ard jdid" modal and accepts -> assets exchange cleanly!
    await expect(page.getByTestId('trade-status-badge')).toContainText(/Ja 3ard jdid/i)
    await page.getByTestId('trade-btn-accept').click()

    await expect(page.getByTestId('trade-modal')).toHaveCount(0)
    await expect(page.getByTestId('activity-feed')).toContainText(/tbdal t9bel/i)
  })
})
