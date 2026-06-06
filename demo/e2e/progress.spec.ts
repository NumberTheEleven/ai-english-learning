/**
 * /progress Page E2E Tests
 *
 * Covers R-039: Dashboard loads with stat cards, score trend chart,
 * grammar distribution chart, CEFR indicator, and CTA navigation.
 */

import { test, expect } from '@playwright/test'

test.describe('/progress page', () => {
  test('should load the progress page', async ({ page }) => {
    await page.goto('/progress')
    await expect(page).toHaveURL('/progress')

    // Header should be visible
    await expect(page.getByText('学习进度')).toBeVisible()
    await expect(page.getByText('追踪你的英语提升轨迹')).toBeVisible()
  })

  test('should display stats summary with 4 stat cards', async ({ page }) => {
    await page.goto('/progress')

    // StatsSummary should show key metrics
    await expect(page.getByText('总练习次数')).toBeVisible()
    await expect(page.getByText('练习时长')).toBeVisible()
    await expect(page.getByText('平均发音分')).toBeVisible()
    await expect(page.getByText('当前 CEFR')).toBeVisible()
  })

  test('should display CEFR indicator', async ({ page }) => {
    await page.goto('/progress')

    // CEFRIndicator should show current level
    await expect(page.getByText('CEFR 等级')).toBeVisible()
    // Should show B1 level
    await expect(page.getByText('B1')).toBeVisible()
  })

  test('should display score trend chart', async ({ page }) => {
    await page.goto('/progress')

    // ScoreTrendChart should be rendered
    await expect(page.getByText('发音分数趋势')).toBeVisible()
  })

  test('should display grammar distribution chart', async ({ page }) => {
    await page.goto('/progress')

    // GrammarDistributionChart should be rendered
    await expect(page.getByText('语法错误分布')).toBeVisible()
  })

  test('should have "继续练习" CTA button linking to /chat', async ({ page }) => {
    await page.goto('/progress')

    const continueButton = page.getByRole('link', { name: '继续练习' })
    await expect(continueButton).toBeVisible()
    await expect(continueButton).toHaveAttribute('href', '/chat')
  })

  test('should have back navigation to home', async ({ page }) => {
    await page.goto('/progress')

    // Back button should link to home
    const backLink = page.locator('a[href="/"]').first()
    await expect(backLink).toBeVisible()
  })

  test('should handle page reload gracefully', async ({ page }) => {
    await page.goto('/progress')
    await page.waitForLoadState('networkidle')

    // Reload the page
    await page.reload()
    await page.waitForLoadState('networkidle')

    // Should still show progress dashboard
    await expect(page.getByText('学习进度')).toBeVisible()
  })
})