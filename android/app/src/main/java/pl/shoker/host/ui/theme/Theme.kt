@file:OptIn(ExperimentalTextApi::class)

package pl.shoker.host.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.ExperimentalTextApi
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import pl.shoker.host.R

/**
 * Te same tokeny co w public/style.css (gra w przeglądarce), żeby natywne
 * ekrany i gra w WebView wyglądały jak jedna aplikacja.
 */
object ShokerColors {
    val bg = Color(0xFF0B0C10)
    val surface = Color(0xFF15171D)
    val surface2 = Color(0xFF1C1F27)
    val line = Color(0x14FFFFFF)
    val line2 = Color(0x24FFFFFF)
    val text = Color(0xFFF3F1EC)
    val muted = Color(0xFFA3A9B5)
    val accent = Color(0xFFF4C56A)
    val accentSoft = Color(0x1FF4C56A)
    val accentInk = Color(0xFF0B0C10)
    val danger = Color(0xFFE2553F)
    val dangerSoft = Color(0xFFF28B7E)
    val safe = Color(0xFF7CC4A4)
    val felt = Color(0xFF1B3A2E)
    val feltDeep = Color(0xFF13261E)
    val feltLight = Color(0xFF22493A)
    val paper = Color(0xFFF6F3EC)
    val cardRed = Color(0xFFD6453D)
    val cardBlack = Color(0xFF16181D)

    // Starsze nazwy, których używają pozostałe ekrany.
    val panel = surface
    val panelSolid = surface
    val chip = surface2
    val lift = surface2
    val accentDim = Color(0xFFB8924A)
    val brass = accent
    val brassDim = accentDim
    val ivory = text
    val ivoryMute = muted
    val ember = danger
    val mist = muted
    val feltLift = surface2
}

private fun inter(weight: Int) = Font(
    R.font.inter,
    weight = FontWeight(weight),
    variationSettings = FontVariation.Settings(FontVariation.weight(weight)),
)

private fun grotesk(weight: Int) = Font(
    R.font.space_grotesk,
    weight = FontWeight(weight),
    variationSettings = FontVariation.Settings(FontVariation.weight(weight)),
)

val Inter = FontFamily(inter(400), inter(500), inter(600), inter(700), inter(800))
val SpaceGrotesk = FontFamily(grotesk(400), grotesk(500), grotesk(600), grotesk(700))

private val colors = darkColorScheme(
    primary = ShokerColors.accent,
    onPrimary = ShokerColors.accentInk,
    secondary = ShokerColors.text,
    onSecondary = ShokerColors.accentInk,
    background = ShokerColors.bg,
    onBackground = ShokerColors.text,
    surface = ShokerColors.surface,
    onSurface = ShokerColors.text,
    surfaceContainerLow = ShokerColors.surface,
    error = ShokerColors.danger,
    onError = ShokerColors.text,
    outline = ShokerColors.line2,
)

private val typography = Typography(
    displayLarge = TextStyle(
        fontFamily = SpaceGrotesk,
        fontWeight = FontWeight.Bold,
        fontSize = 44.sp,
        lineHeight = 46.sp,
        letterSpacing = (-1.2).sp,
        color = ShokerColors.text,
    ),
    headlineMedium = TextStyle(
        fontFamily = SpaceGrotesk,
        fontWeight = FontWeight.Bold,
        fontSize = 30.sp,
        lineHeight = 34.sp,
        letterSpacing = (-0.6).sp,
        color = ShokerColors.text,
    ),
    titleLarge = TextStyle(
        fontFamily = SpaceGrotesk,
        fontWeight = FontWeight.Bold,
        fontSize = 22.sp,
        lineHeight = 26.sp,
        letterSpacing = (-0.3).sp,
        color = ShokerColors.text,
    ),
    titleMedium = TextStyle(
        fontFamily = Inter,
        fontWeight = FontWeight.SemiBold,
        fontSize = 16.sp,
        lineHeight = 22.sp,
        color = ShokerColors.text,
    ),
    bodyLarge = TextStyle(
        fontFamily = Inter,
        fontWeight = FontWeight.Normal,
        fontSize = 16.sp,
        lineHeight = 24.sp,
        color = ShokerColors.text,
    ),
    bodyMedium = TextStyle(
        fontFamily = Inter,
        fontWeight = FontWeight.Normal,
        fontSize = 14.sp,
        lineHeight = 20.sp,
        color = ShokerColors.muted,
    ),
    labelLarge = TextStyle(
        fontFamily = Inter,
        fontWeight = FontWeight.Bold,
        fontSize = 16.sp,
    ),
    labelMedium = TextStyle(
        fontFamily = Inter,
        fontWeight = FontWeight.SemiBold,
        fontSize = 12.sp,
        letterSpacing = 1.sp,
    ),
)

@Composable
fun ShokerTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = colors,
        typography = typography,
        content = content,
    )
}
