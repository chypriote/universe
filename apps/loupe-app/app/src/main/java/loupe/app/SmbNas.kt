package loupe.app

import com.hierynomus.msdtyp.AccessMask
import com.hierynomus.msdtyp.FileTime
import com.hierynomus.msfscc.fileinformation.FileBasicInformation
import com.hierynomus.mssmb2.SMB2CreateDisposition
import com.hierynomus.mssmb2.SMB2ShareAccess
import com.hierynomus.smbj.SMBClient
import com.hierynomus.smbj.SmbConfig
import com.hierynomus.smbj.auth.AuthenticationContext
import com.hierynomus.smbj.security.bc.BCSecurityProvider
import com.hierynomus.smbj.share.DiskShare
import java.io.FilterInputStream
import java.io.InputStream
import java.util.EnumSet
import loupe.core.Nas

/** One share of the NAS, over SMB. */
class SmbNas(host: String, share: String, user: String, password: String) : Nas, AutoCloseable {
    // Android has no MD4, which the login needs: Bouncy Castle brings it.
    private val client = SMBClient(SmbConfig.builder().withSecurityProvider(BCSecurityProvider()).build())
    private val connection = client.connect(host)
    private val disk = connection
        .authenticate(AuthenticationContext(user, password.toCharArray(), ""))
        .connectShare(share) as DiskShare

    private fun path(path: String) = path.replace('/', '\\')

    private fun open(path: String, access: AccessMask, disposition: SMB2CreateDisposition) =
        disk.openFile(
            path(path),
            EnumSet.of(access),
            null,
            EnumSet.of(SMB2ShareAccess.FILE_SHARE_READ),
            disposition,
            null,
        )

    override fun exists(path: String) = disk.fileExists(path(path))

    override fun read(path: String): InputStream {
        val file = open(path, AccessMask.GENERIC_READ, SMB2CreateDisposition.FILE_OPEN)
        return object : FilterInputStream(file.inputStream) {
            override fun close() {
                super.close()
                file.close()
            }
        }
    }

    override fun create(path: String, content: InputStream, modifiedMillis: Long) {
        val parts = path.split('/').dropLast(1)
        for (depth in 1..parts.size) {
            val folder = path(parts.take(depth).joinToString("/"))
            if (!disk.folderExists(folder)) disk.mkdir(folder)
        }
        // FILE_CREATE fails when the file is there: nothing is overwritten.
        open(path, AccessMask.GENERIC_ALL, SMB2CreateDisposition.FILE_CREATE).use { file ->
            file.outputStream.use { content.copyTo(it, 1 shl 16) }
            val unchanged = FileTime(0)
            file.setFileInformation(
                FileBasicInformation(unchanged, unchanged, FileTime.ofEpochMillis(modifiedMillis), unchanged, 0),
            )
        }
    }

    override fun remove(path: String) = disk.rm(path(path))

    override fun close() = client.close()
}
