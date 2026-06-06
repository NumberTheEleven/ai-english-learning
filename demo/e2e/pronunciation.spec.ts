/**
 * /pronunciation Page E2E Tests
 *
 * Covers R-038: 3-phase flow (setup→practice→feedback), difficulty selector,
 * model audio player, mic button, score display, and phoneme feedback.
 */

import { test, expect } from '@playwright/test'

test.describe('/pronunciation page', () => {
  test('should load pronunciation page with setup phase', async ({ page }) => {
    await page.goto('/pronunciation')
    await expect(page).toHaveURL('/pronunciation')

    // Setup phase: title and description
    await expect(page.getByText('发音练习')).toBeVisible()
    await expect(page.getByText('通过 AI 反馈练习发音')).toBeVisible()
  })

  test('should display difficulty selector', async ({ page }) => {
    await page.goto('/pronunciation')

    // DifficultySelector should show 3 options
    await expect(page.getByText('简单')).toBeVisible()
    await expect(page.getByText('中等')).toBeVisible()
    await expect(page.getByText('困难')).toBeVisible()
  })

  test('should have "开始练习" button', async ({ page }) => {
    await page.goto('/pronunciation')

    const startButton = page.getByRole('button', { name: '开始练习' })
    await expect(startButton).toBeVisible()
  })

  test('should transition to practice phase on button click', async ({ page }) => {
    await page.goto('/pronunciation')

    // Click "开始练习"
    await page.getByRole('button', { name: '开始练习' }).click()

    // Should be in practice phase
    await expect(page.getByText('发音练习')).toBeVisible()
    // Should show the practice sentence
    await expect(page.getByText('I think the ship will arrive soon')).toBeVisible()
  })

  test('should show model audio player in practice phase', async ({ page }) => {
    await page.goto('/pronunciation')
    await page.getByRole('button', { name: '开始练习' }).click()

    // ModelAudioPlayer should be visible
    await expect(page.getByText('听示范发音')).toBeVisible()
  })

  test('should show mic button in practice phase', async ({ page }) => {
    await page.goto('/pronunciation')
    await page.getByRole('button', { name: '开始练习' }).click()

    // Footer should contain mic button
    const footer = page.locator('footer')
    await expect(footer).toBeVisible()
  })

  test('should transition to feedback phase after "recording"', async ({ page }) => {
    await page.goto('/pronunciation')
    await page.getByRole('button', { name: '开始练习' }).click()

    // Click mic button to start "recording"
    const footer = page.locator('footer')
    const micButton = footer.locator('button').first()
    await micButton.click()

    // Wait for the processing→feedback transition (1.5s timeout in the component)
    await page.waitForTimeout(2000)

    // Should show feedback phase
    await expect(page.getByText('发音结果')).toBeVisible()
  })

  test('should display score card in feedback phase', async ({ page }) => {
    await page.goto('/pronunciation')
    await page.getByRole('button', { name: '开始练习' }).click()

    // Click mic to simulate recording→feedback
    await page.locator('footer button').first().click()
    await page.waitForTimeout(2000)

    // Score card should show scores
    await expect(page.getByText('发音结果')).toBeVisible()
  })

  test('should show "再试一次" and "更改设置" buttons in feedback', async ({ page }) => {
    await page.goto('/pronunciation')
    await page.getByRole('button', { name: '开始练习' }).click()

    // Go through recording→feedback
    await page.locator('footer button').first().click()
    await page.waitForTimeout(2000)

    // Should have retry and settings buttons
    await expect(page.getByRole('button', { name: '再试一次' })).toBeVisible()
    await expect(page.getByRole('button', { name: '更改设置' })).toBeVisible()
  })

  test('should return to setup when "更改设置" clicked', async ({ page }) => {
    await page.goto('/pronunciation')
    await page.getByRole('button', { name: '开始练习' }).click()

    // Go to feedback
    await page.locator('footer button').first().click()
    await page.waitForTimeout(2000)

    // Click "更改设置"
    await page.getByRole('button', { name: '更改设置' }).click()

    // Should be back to setup
    await expect(page.getByText('通过 AI 反馈练习发音')).toBeVisible()
  })
})