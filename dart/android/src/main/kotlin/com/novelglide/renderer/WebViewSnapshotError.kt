package com.novelglide.renderer

/** Why the native side could not answer. */
internal class WebViewSnapshotError(
    val code: String,
    override val message: String,
) : Exception(message)
