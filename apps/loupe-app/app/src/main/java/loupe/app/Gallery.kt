package loupe.app

import android.app.PendingIntent
import android.content.ContentUris
import android.content.Context
import android.graphics.Bitmap
import android.graphics.ImageDecoder
import android.net.Uri
import android.provider.MediaStore
import android.provider.MediaStore.Images.Media
import android.util.Size
import androidx.exifinterface.media.ExifInterface
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.IOException
import java.io.InputStream
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import loupe.core.Photo

private const val SMALL_SIDE = 1600

/** The pictures of the phone. */
class Gallery(private val context: Context) {
    private val resolver get() = context.contentResolver

    fun photos(): List<Photo> {
        val columns = arrayOf(
            Media._ID,
            Media.DISPLAY_NAME,
            Media.DATE_TAKEN,
            Media.DATE_MODIFIED,
            Media.SIZE,
            Media.OWNER_PACKAGE_NAME,
            Media.RELATIVE_PATH,
        )
        val found = mutableListOf<Photo>()
        resolver.query(Media.EXTERNAL_CONTENT_URI, columns, null, null, null)?.use { rows ->
            while (rows.moveToNext()) {
                found += Photo(
                    id = rows.getLong(0),
                    name = rows.getString(1) ?: "${rows.getLong(0)}.jpg",
                    takenMillis = rows.getLong(2).takeIf { it > 0 },
                    modifiedMillis = rows.getLong(3) * 1000,
                    size = rows.getLong(4),
                    owner = rows.getString(5),
                    folder = rows.getString(6).orEmpty(),
                )
            }
        }
        return found
    }

    private fun uri(id: Long): Uri = ContentUris.withAppendedId(Media.EXTERNAL_CONTENT_URI, id)

    /** The file as it is, with its location data. */
    fun original(photo: Photo): InputStream =
        resolver.openInputStream(MediaStore.setRequireOriginal(uri(photo.id)))
            ?: throw IOException("${photo.name} cannot be read.")

    fun thumbnail(id: Long, side: Int): Bitmap = resolver.loadThumbnail(uri(id), Size(side, side), null)

    fun picture(id: Long, side: Int = SMALL_SIDE): Bitmap =
        ImageDecoder.decodeBitmap(ImageDecoder.createSource(resolver, uri(id))) { decoder, info, _ ->
            decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
            val long = maxOf(info.size.width, info.size.height)
            if (long > side) {
                decoder.setTargetSize(info.size.width * side / long, info.size.height * side / long)
            }
        }

    /** A JPEG of 1600 px on the long side, with the capture time and without the location. */
    fun smallCopy(photo: Photo): ByteArray {
        val bytes = ByteArrayOutputStream()
        picture(photo.id).compress(Bitmap.CompressFormat.JPEG, 88, bytes)
        val file = File.createTempFile("small", ".jpg", context.cacheDir)
        try {
            file.writeBytes(bytes.toByteArray())
            val time = Instant.ofEpochMilli(photo.takenMillis ?: photo.modifiedMillis)
                .atZone(ZoneId.systemDefault())
            ExifInterface(file).apply {
                setAttribute(ExifInterface.TAG_DATETIME_ORIGINAL, EXIF_TIME.format(time))
                saveAttributes()
            }
            return file.readBytes()
        } finally {
            file.delete()
        }
    }

    /** Android asks the Owner to confirm this. */
    fun deleteRequest(ids: List<Long>): PendingIntent =
        MediaStore.createDeleteRequest(resolver, ids.map(::uri))

    private companion object {
        val EXIF_TIME: DateTimeFormatter = DateTimeFormatter.ofPattern("yyyy:MM:dd HH:mm:ss")
    }
}
