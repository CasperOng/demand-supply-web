package com.marketmotion.app

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

private val LightColorScheme = lightColorScheme(
    primary = Color(0xFF2563EB),
    onPrimary = Color.White,
    primaryContainer = Color(0xFFDEE6FF),
    onPrimaryContainer = Color(0xFF001849),
    secondary = Color(0xFF92400E),
    onSecondary = Color.White,
    background = Color(0xFFF5F6F7),
    surface = Color.White,
    onSurface = Color(0xFF252B33)
)

private val DarkColorScheme = darkColorScheme(
    primary = Color(0xFF60A5FA),
    onPrimary = Color(0xFF001849),
    primaryContainer = Color(0xFF003DAE),
    onPrimaryContainer = Color(0xFFDEE6FF),
    secondary = Color(0xFFFB923C),
    onSecondary = Color(0xFF4A1800),
    background = Color(0xFF1A1C1E),
    surface = Color(0xFF1A1C1E),
    onSurface = Color(0xFFE3E2E6)
)

@Composable
fun MarketMotionTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit
) {
    val colorScheme = if (darkTheme) DarkColorScheme else LightColorScheme

    MaterialTheme(
        colorScheme = colorScheme,
        content = content
    )
}
