import { Router } from 'express';
import {
  getState,
  getPublicState,
  getAdminState,
  postAdminLogin,
  patchUnit,
  putPayment,
  deletePayment,
  postFloor,
  patchFloor,
  deleteFloor,
  patchSettings,
  postRestore,
  putExpense,
} from '../controllers/dbController.js';

const router = Router();

router.get('/state', getState);
router.get('/public-state', getPublicState);
router.post('/admin/login', postAdminLogin);
router.get('/admin/state', getAdminState);
router.patch('/units/:unitCode', patchUnit);
router.put('/payments', putPayment);
router.delete('/payments/:unitCode/:monthKey', deletePayment);
router.put('/expenses', putExpense);
router.post('/floors', postFloor);
router.patch('/floors/:floorId', patchFloor);
router.delete('/floors/:floorId', deleteFloor);
router.patch('/settings', patchSettings);
router.post('/restore', postRestore);

export default router;
