package app.littledays.film

import android.util.Base64
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.URL
import java.security.Signature
import java.security.cert.CertificateFactory
import javax.net.ssl.HttpsURLConnection

internal object GoogleAccount {
  // The native Google Sign-In SDK handles the interactive account selection.
  suspend fun verify(token: String, client: String, subject: String): Boolean = withContext(Dispatchers.IO) {
    val parts = token.split(".")
    require(parts.size == 3)
    fun decode(part: String) = Base64.decode(part, Base64.URL_SAFE or Base64.NO_WRAP or Base64.NO_PADDING)
    val header = JSONObject(String(decode(parts[0]), Charsets.UTF_8))
    require(header.getString("alg") == "RS256")
    val connection = URL("https://www.googleapis.com/oauth2/v1/certs").openConnection() as HttpsURLConnection
    connection.connectTimeout = 10000
    connection.readTimeout = 10000
    val keys = try {
      connection.inputStream.bufferedReader().use { JSONObject(it.readText()) }
    } finally { connection.disconnect() }
    val cert = CertificateFactory.getInstance("X.509")
      .generateCertificate(keys.getString(header.getString("kid")).byteInputStream())
    val signature = Signature.getInstance("SHA256withRSA")
    signature.initVerify(cert.publicKey)
    signature.update((parts[0]+"."+parts[1]).toByteArray(Charsets.US_ASCII))
    require(signature.verify(decode(parts[2])))
    val claims = JSONObject(String(decode(parts[1]), Charsets.UTF_8))
    require(claims.getString("iss") in listOf("accounts.google.com", "https://accounts.google.com"))
    require(claims.getString("aud") == client && claims.getString("sub") == subject)
    require(claims.getLong("exp") > System.currentTimeMillis()/1000 && claims.getBoolean("email_verified"))
    subject.isNotBlank()
  }
}
