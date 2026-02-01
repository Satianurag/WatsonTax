import {
    S3Client,
    PutObjectCommand,
    GetObjectCommand,
    DeleteObjectCommand,
    HeadObjectCommand,
    ListObjectsV2Command,
    CopyObjectCommand,
    DeleteObjectsCommand,
} from "@aws-sdk/client-s3"
import { getSignedUrl } from "@aws-sdk/s3-request-presigner"
import config from "./config"

/**
 * Creates an authorized S3 client for IBM Cloud Object Storage
 */
function createClient(): S3Client {
    return new S3Client({
        endpoint: `https://${config.storage.endpoint}`,
        region: config.storage.region,
        credentials: {
            accessKeyId: config.storage.accessKeyId,
            secretAccessKey: config.storage.secretAccessKey,
        },
        forcePathStyle: true, // Required for IBM COS
    })
}

/**
 * Upload a file to IBM Cloud Object Storage
 */
export async function uploadFile(
    file: Buffer,
    key: string,
    contentType: string
): Promise<{ key: string; bucket: string; size: number }> {
    const client = createClient()

    await client.send(
        new PutObjectCommand({
            Bucket: config.storage.bucket,
            Key: key,
            Body: file,
            ContentType: contentType,
        })
    )

    return {
        key,
        bucket: config.storage.bucket,
        size: file.length,
    }
}

/**
 * Download a file from IBM Cloud Object Storage as a Buffer
 */
export async function downloadFile(key: string): Promise<Buffer> {
    const client = createClient()

    const response = await client.send(
        new GetObjectCommand({
            Bucket: config.storage.bucket,
            Key: key,
        })
    )

    if (!response.Body) {
        throw new Error(`File ${key} not found in bucket ${config.storage.bucket}`)
    }

    const bytes = await response.Body.transformToByteArray()
    return Buffer.from(bytes)
}

/**
 * Delete a file from IBM Cloud Object Storage
 */
export async function deleteFile(key: string): Promise<void> {
    const client = createClient()

    await client.send(
        new DeleteObjectCommand({
            Bucket: config.storage.bucket,
            Key: key,
        })
    )
}

/**
 * Delete all files under a specific prefix (folder)
 */
export async function deleteFolder(prefix: string): Promise<void> {
    const client = createClient()
    let continuationToken: string | undefined

    do {
        const listResponse = await client.send(
            new ListObjectsV2Command({
                Bucket: config.storage.bucket,
                Prefix: prefix,
                ContinuationToken: continuationToken,
            })
        )

        if (listResponse.Contents && listResponse.Contents.length > 0) {
            const objectsToDelete = listResponse.Contents.map((obj) => ({
                Key: obj.Key,
            }))

            await client.send(
                new DeleteObjectsCommand({
                    Bucket: config.storage.bucket,
                    Delete: {
                        Objects: objectsToDelete,
                        Quiet: true,
                    },
                })
            )
        }

        continuationToken = listResponse.NextContinuationToken
    } while (continuationToken)
}

/**
 * Copy a file within the same bucket
 */
export async function copyFile(sourceKey: string, destinationKey: string): Promise<void> {
    const client = createClient()

    await client.send(
        new CopyObjectCommand({
            Bucket: config.storage.bucket,
            CopySource: `${config.storage.bucket}/${sourceKey}`,
            Key: destinationKey,
        })
    )
}

/**
 * Move a file within the same bucket (Copy + Delete)
 */
export async function moveFile(sourceKey: string, destinationKey: string): Promise<void> {
    await copyFile(sourceKey, destinationKey)
    await deleteFile(sourceKey)
}

/**
 * Get a pre-signed URL for temporary access (e.g. for browser display)
 */
export async function getSignedDownloadUrl(key: string, expiresInSeconds: number = 3600): Promise<string> {
    const client = createClient()

    const command = new GetObjectCommand({
        Bucket: config.storage.bucket,
        Key: key,
    })

    return await getSignedUrl(client, command, { expiresIn: expiresInSeconds })
}

/**
 * Check if a file exists and get its metadata
 */
export async function getFileMetadata(key: string) {
    const client = createClient()

    try {
        const response = await client.send(
            new HeadObjectCommand({
                Bucket: config.storage.bucket,
                Key: key,
            })
        )
        return response
    } catch (error: any) {
        if (error.name === "NotFound" || error.$metadata?.httpStatusCode === 404) {
            return null
        }
        throw error
    }
}

/**
 * Get the total size of files under a specific prefix (folder)
 */
export async function getFolderSize(prefix: string): Promise<number> {
    const client = createClient()
    let totalSize = 0
    let continuationToken: string | undefined

    do {
        const response = await client.send(
            new ListObjectsV2Command({
                Bucket: config.storage.bucket,
                Prefix: prefix,
                ContinuationToken: continuationToken,
            })
        )

        if (response.Contents) {
            for (const item of response.Contents) {
                totalSize += item.Size || 0
            }
        }

        continuationToken = response.NextContinuationToken
    } while (continuationToken)

    return totalSize
}
