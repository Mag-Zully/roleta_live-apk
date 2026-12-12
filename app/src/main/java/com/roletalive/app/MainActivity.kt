package com.roletalive.app

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.*
import android.provider.Settings
import android.view.Gravity
import android.widget.*
import java.net.Inet4Address
import java.net.NetworkInterface

class MainActivity : Activity() {
    private val handler = Handler(Looper.getMainLooper())
    private lateinit var input: EditText
    private lateinit var toggle: Button
    private lateinit var statusBadge: TextView
    private lateinit var info: TextView

    private fun dp(v: Int): Int = (v * resources.displayMetrics.density).toInt()

    private fun cardBg(fill: Int, stroke: Int, radiusDp: Int = 18): GradientDrawable =
        GradientDrawable().apply {
            setColor(fill)
            setStroke(dp(1), stroke)
            cornerRadius = dp(radiusDp).toFloat()
        }

    private fun gradBtn(colors: IntArray, stroke: Int, radiusDp: Int = 16): GradientDrawable =
        GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT, colors).apply {
            setStroke(dp(1), stroke)
            cornerRadius = dp(radiusDp).toFloat()
        }

    private val refresh = object : Runnable {
        override fun run() {
            toggle.text = if (Stats.running) "⏹ DESLIGAR SERVIDOR" else "▶ LIGAR SERVIDOR"
            toggle.background = gradBtn(
                if (Stats.running) intArrayOf(0xFF9F1239.toInt(), 0xFFBE123C.toInt())
                else intArrayOf(0xFF065F46.toInt(), 0xFF059669.toInt()),
                if (Stats.running) 0xFFFB7185.toInt() else 0xFF34D399.toInt()
            )
            input.isEnabled = !Stats.running
            val ip = try {
                NetworkInterface.getNetworkInterfaces().toList().flatMap { it.inetAddresses.toList() }
                    .firstOrNull { it is Inet4Address && it.isSiteLocalAddress }?.hostAddress
            } catch (e: Exception) { null }

            statusBadge.text = if (Stats.connected) "● AO VIVO CONECTADO" else "○ ${Stats.status.uppercase()}"
            statusBadge.setTextColor(if (Stats.connected) 0xFF34D399.toInt() else 0xFFFBBF24.toInt())

            info.text = "Chats: ${Stats.chats}   •   Presentes: ${Stats.gifts}\n" +
                "Seguidores: ${Stats.follows}   •   Likes: ${Stats.likes}   •   Shares: ${Stats.shares}\n\n" +
                "Rede local: http://${ip ?: "sem Wi-Fi"}:8080"
            handler.postDelayed(this, 1000)
        }
    }

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        val prefs = getSharedPreferences("cfg", MODE_PRIVATE)
        val scroll = ScrollView(this).apply { setBackgroundColor(0xFF07040F.toInt()) }
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(dp(22), dp(36), dp(22), dp(28))
        }

        // Header with App Icon + Title + v1.0.2
        val header = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(0, 0, 0, dp(22))
        }
        val logo = ImageView(this).apply {
            setImageResource(R.drawable.ic_launcher_fg)
            background = cardBg(0xFF1A0B2E.toInt(), 0xFFFBBF24.toInt(), 24)
            setPadding(dp(8), dp(8), dp(8), dp(8))
        }
        val title = TextView(this).apply {
            text = "ROLETA LIVE"
            textSize = 26f
            setTypeface(null, Typeface.BOLD)
            setTextColor(Color.WHITE)
            gravity = Gravity.CENTER
            setPadding(0, dp(10), 0, dp(2))
        }
        val ver = TextView(this).apply {
            text = "VERSÃO 1.0.2 • TIKTOK RPG"
            textSize = 12f
            setTypeface(null, Typeface.BOLD)
            setTextColor(0xFFFBBF24.toInt())
            background = cardBg(0xFF2B103D.toInt(), 0xFFA855F7.toInt(), 50)
            setPadding(dp(14), dp(4), dp(14), dp(4))
        }
        header.addView(logo, LinearLayout.LayoutParams(dp(84), dp(84)))
        header.addView(title)
        header.addView(ver)

        // Input Card
        val cfgCard = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = cardBg(0xFF120B20.toInt(), 0xFF6B21A8.toInt(), 18)
            setPadding(dp(16), dp(16), dp(16), dp(16))
        }
        val lbl = TextView(this).apply {
            text = "CONTA DO TIKTOK (@)"
            textSize = 11f
            setTypeface(null, Typeface.BOLD)
            setTextColor(0xFFC4B5FD.toInt())
            setPadding(0, 0, 0, dp(6))
        }
        input = EditText(this).apply {
            hint = "@usuario"
            setHintTextColor(0xFF64748B.toInt())
            setTextColor(Color.WHITE)
            textSize = 18f
            setTypeface(null, Typeface.BOLD)
            setSingleLine()
            background = cardBg(0xFF090512.toInt(), 0xFF4C1D95.toInt(), 12)
            setPadding(dp(14), dp(12), dp(14), dp(12))
            setText(prefs.getString("user", "goeuntakata"))
        }

        fun start() {
            val user = input.text.toString().trim().removePrefix("@")
            if (user.isEmpty()) return
            prefs.edit().putString("user", user).apply()
            startForegroundService(Intent(this, LiveBridgeService::class.java))
        }

        toggle = Button(this).apply {
            text = "▶ LIGAR SERVIDOR"
            setTextColor(Color.WHITE)
            textSize = 15f
            setTypeface(null, Typeface.BOLD)
            setOnClickListener {
                if (Stats.running) stopService(Intent(this@MainActivity, LiveBridgeService::class.java)) else start()
            }
        }
        cfgCard.addView(lbl)
        cfgCard.addView(input, LinearLayout.LayoutParams(-1, -2).apply { bottomMargin = dp(12) })
        cfgCard.addView(toggle, LinearLayout.LayoutParams(-1, dp(50)))

        // Status Card
        val statusCard = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = cardBg(0xFF100A1B.toInt(), 0xFF334155.toInt(), 18)
            setPadding(dp(16), dp(14), dp(16), dp(14))
        }
        statusBadge = TextView(this).apply {
            textSize = 13f
            setTypeface(null, Typeface.BOLD)
            setPadding(0, 0, 0, dp(8))
        }
        info = TextView(this).apply {
            textSize = 14f
            setTextColor(0xFFE2E8F0.toInt())
            setLineSpacing(dp(4).toFloat(), 1f)
        }
        statusCard.addView(statusBadge)
        statusCard.addView(info)

        // Open Roulette CTA
        val open = Button(this).apply {
            text = "🎡 ABRIR ROLETA (TELA CHEIA)"
            setTextColor(Color.WHITE)
            textSize = 18f
            setTypeface(null, Typeface.BOLD)
            background = gradBtn(intArrayOf(0xFFE11D48.toInt(), 0xFF9333EA.toInt()), 0xFFFBBF24.toInt(), 18)
            setOnClickListener {
                if (!Stats.running) start()
                startActivity(Intent(this@MainActivity, RouletteActivity::class.java))
            }
        }

        val battery = Button(this).apply {
            text = "🔋 Desativar otimização de bateria"
            setTextColor(0xFFCBD5E1.toInt())
            textSize = 13f
            background = cardBg(0xFF140F1F.toInt(), 0xFF475569.toInt(), 14)
            setOnClickListener {
                startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))
            }
        }

        root.addView(header)
        root.addView(cfgCard, LinearLayout.LayoutParams(-1, -2).apply { bottomMargin = dp(14) })
        root.addView(statusCard, LinearLayout.LayoutParams(-1, -2).apply { bottomMargin = dp(18) })
        root.addView(open, LinearLayout.LayoutParams(-1, dp(68)).apply { bottomMargin = dp(14) })
        root.addView(battery, LinearLayout.LayoutParams(-1, dp(46)))

        scroll.addView(root)
        setContentView(scroll)

        if (Build.VERSION.SDK_INT >= 33) requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1)
        else if (Build.VERSION.SDK_INT <= 28) requestPermissions(arrayOf(Manifest.permission.WRITE_EXTERNAL_STORAGE), 1)
    }

    override fun onResume() { super.onResume(); handler.post(refresh) }
    override fun onPause() { super.onPause(); handler.removeCallbacks(refresh) }
}
