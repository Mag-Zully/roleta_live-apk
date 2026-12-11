package com.roletalive.app

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.graphics.Color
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
    private lateinit var info: TextView

    private val refresh = object : Runnable {
        override fun run() {
            toggle.text = if (Stats.running) "DESLIGAR SERVIDOR" else "LIGAR SERVIDOR"
            input.isEnabled = !Stats.running
            val ip = try {
                NetworkInterface.getNetworkInterfaces().toList().flatMap { it.inetAddresses.toList() }
                    .firstOrNull { it is Inet4Address && it.isSiteLocalAddress }?.hostAddress
            } catch (e: Exception) { null }
            info.text = "Status: ${Stats.status}\n\nChats: ${Stats.chats}   Presentes: ${Stats.gifts}\n" +
                "Seguidores: ${Stats.follows}   Likes: ${Stats.likes}   Shares: ${Stats.shares}\n\n" +
                "Rede local: http://${ip ?: "sem Wi-Fi"}:8080"
            handler.postDelayed(this, 1000)
        }
    }

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        val prefs = getSharedPreferences("cfg", MODE_PRIVATE)
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER
            setPadding(48, 48, 48, 48); setBackgroundColor(Color.parseColor("#07040f"))
        }
        input = EditText(this).apply { hint = "@usuario do TikTok"; setSingleLine(); setText(prefs.getString("user", "goeuntakata")) }
        fun button(label: String, action: () -> Unit) = Button(this).apply { text = label; setOnClickListener { action() } }
        fun start() {
            val user = input.text.toString().trim().removePrefix("@")
            if (user.isEmpty()) return
            prefs.edit().putString("user", user).apply()
            startForegroundService(Intent(this, LiveBridgeService::class.java))
        }
        toggle = button("LIGAR SERVIDOR") {
            if (Stats.running) stopService(Intent(this, LiveBridgeService::class.java)) else start()
        }
        info = TextView(this).apply { textSize = 16f; setTextColor(Color.WHITE); setPadding(0, 32, 0, 32) }
        val open = button("ABRIR ROLETA (TELA CHEIA)") {
            if (!Stats.running) start()
            startActivity(Intent(this, RouletteActivity::class.java))
        }.apply { textSize = 20f; minHeight = 200 }
        val battery = button("Desativar otimização de bateria") {
            startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))
        }
        listOf(input, toggle, info, open, battery).forEach { root.addView(it, LinearLayout.LayoutParams(-1, -2)) }
        setContentView(root)
        if (Build.VERSION.SDK_INT >= 33) requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1)
        else if (Build.VERSION.SDK_INT <= 28) requestPermissions(arrayOf(Manifest.permission.WRITE_EXTERNAL_STORAGE), 1)
    }

    override fun onResume() { super.onResume(); handler.post(refresh) }
    override fun onPause() { super.onPause(); handler.removeCallbacks(refresh) }
}
