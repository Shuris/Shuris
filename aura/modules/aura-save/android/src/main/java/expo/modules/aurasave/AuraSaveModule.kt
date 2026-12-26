package expo.modules.aurasave

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.provider.DocumentsContract
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import kotlin.concurrent.thread

private const val REQUEST = 48211

/** Abre o seletor "Salvar como" do Android e copia um arquivo do cache para o destino escolhido. */
class AuraSaveModule : Module() {
  private class Pending(val source: File, val promise: Promise)

  private var pending: Pending? = null

  override fun definition() = ModuleDefinition {
    Name("AuraSave")

    AsyncFunction("saveAs") { sourceUri: String, name: String, mime: String, promise: Promise ->
      val activity = appContext.currentActivity
      if (activity == null) {
        promise.reject(CodedException("ERR_NO_ACTIVITY", "Tela indisponível para escolher o destino.", null))
        return@AsyncFunction
      }
      if (pending != null) {
        promise.reject(CodedException("ERR_BUSY", "Já existe um salvamento em andamento.", null))
        return@AsyncFunction
      }
      pending = Pending(File(requireNotNull(Uri.parse(sourceUri).path)), promise)
      val intent = Intent(Intent.ACTION_CREATE_DOCUMENT)
        .addCategory(Intent.CATEGORY_OPENABLE)
        .setType(mime)
        .putExtra(Intent.EXTRA_TITLE, name)
      try {
        activity.startActivityForResult(intent, REQUEST)
      } catch (e: Exception) {
        pending = null
        promise.reject(CodedException("ERR_PICKER", "Não foi possível abrir o seletor de arquivos.", e))
      }
    }

    OnActivityResult { _, payload ->
      if (payload.requestCode != REQUEST) return@OnActivityResult
      val current = pending ?: return@OnActivityResult
      pending = null
      val target = payload.data?.data
      if (payload.resultCode != Activity.RESULT_OK || target == null) {
        current.promise.resolve(false)
        return@OnActivityResult
      }
      val resolver = requireNotNull(appContext.reactContext).contentResolver
      thread {
        try {
          val output = resolver.openOutputStream(target, "wt") ?: throw IllegalStateException("Destino indisponível")
          output.use { out -> current.source.inputStream().use { it.copyTo(out) } }
          current.promise.resolve(true)
        } catch (e: Exception) {
          // Não deixa um arquivo pela metade no destino.
          runCatching { DocumentsContract.deleteDocument(resolver, target) }
          current.promise.reject(CodedException("ERR_WRITE", "Não foi possível gravar o arquivo.", e))
        }
      }
    }
  }
}
