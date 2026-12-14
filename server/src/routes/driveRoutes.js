import { Router } from 'express';
import { isPublicDriveMedia } from '../services/dbService.js';
import {
  authenticatedCredential, driveWriteLimiter, mediaLimiter, noStore, protectAdminAction, requireAdmin,
} from '../middleware/security.js';
import { uploadMiddleware } from '../middleware/upload.js';
import { forms, validateBody, validateDriveParam, validateParam } from '../middleware/validate.js';
import {
  status, syncAll, syncUnit, createRoomFolder, renameFolder, uploadFiles,
  deleteItem, inspectMedia, streamFile, streamImage,
} from '../controllers/driveController.js';

const router = Router();
router.use(noStore);

async function requireMediaAccess(req, res, next) {
  try {
    if (await authenticatedCredential(req) || await isPublicDriveMedia(req.params.fileId)) {
      return next();
    }
    return res.status(404).json({ ok: false, message: 'Media not found.' });
  } catch (error) {
    next(error);
  }
}

const mediaRequests = mediaLimiter();
router.get('/stream/:fileId', mediaRequests, validateDriveParam('fileId'), requireMediaAccess, streamFile);
router.get('/image/:fileId', mediaRequests, validateDriveParam('fileId'), requireMediaAccess, streamImage);

router.get('/status', requireAdmin, status);
router.use(protectAdminAction, requireAdmin, driveWriteLimiter);
router.post('/sync-all', syncAll);
router.post('/sync/:unitId', validateParam('unitId'), validateBody(forms.driveSync), syncUnit);
router.post('/units/:unitId/folders', validateParam('unitId'), validateBody(forms.driveFolder), createRoomFolder);
router.patch('/folders/:folderId', validateDriveParam('folderId'), validateBody(forms.driveFolder), renameFolder);
const parseUpload = uploadMiddleware.array('files', 20);
let activeUploads = 0;
router.post('/upload', (req, res, next) => {
  if (activeUploads >= 2) {
    return res.status(429).json({ ok: false, messageBn: 'আপলোড চলছে, একটু পরে আবার চেষ্টা করুন।' });
  }
  activeUploads += 1;
  res.once('close', () => { activeUploads -= 1; });
  parseUpload(req, res, next);
}, uploadFiles);
router.delete('/files/:fileId', validateDriveParam('fileId'), deleteItem);
router.delete('/file/:fileId', validateDriveParam('fileId'), deleteItem);
router.post('/inspect-media', validateBody(forms.driveFile), inspectMedia);

export default router;
