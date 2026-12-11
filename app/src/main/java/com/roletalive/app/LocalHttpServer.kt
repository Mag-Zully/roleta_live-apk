package com.roletalive.app

import android.content.Context
import fi.iki.elonen.NanoHTTPD

class LocalHttpServer(private val ctx: Context) : NanoHTTPD(8080) {
    override fun serve(session: IHTTPSession): Response {
        val res = if (session.uri == "/status") {
            newFixedLengthResponse(Response.Status.OK, "application/json", Stats.json())
        } else {
            val path = session.uri.trimStart('/').ifEmpty { "index.html" }
            val mime = when (path.substringAfterLast('.')) {
                "html" -> "text/html; charset=utf-8"
                "css" -> "text/css; charset=utf-8"
                "js" -> "application/javascript; charset=utf-8"
                else -> "application/octet-stream"
            }
            try { newChunkedResponse(Response.Status.OK, mime, ctx.assets.open(path)) }
            catch (e: Exception) { newFixedLengthResponse(Response.Status.NOT_FOUND, "text/plain", "404") }
        }
        res.addHeader("Cache-Control", "no-store")
        return res
    }
}
