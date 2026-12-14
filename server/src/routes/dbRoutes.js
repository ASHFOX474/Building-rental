import { Router } from 'express';
import {
  getPublicState,
  getAdminState,
  postAdminLogin,
  postAdminLogout,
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

import {
  loginAccountLimiter,
  loginIpLimiter,
  noStore,
  protectAdminAction,
  requireAdmin,
} from '../middleware/security.js';

import { forms, validateBody, validateMonthParam, validateParam } from '../middleware/validate.js';

const router = Router();
router.use(noStore);

router.get('/state', getPublicState);
router.get('/public-state', getPublicState);
router.post('/admin/login', protectAdminAction, loginIpLimiter, loginAccountLimiter, postAdminLogin);
router.post('/admin/logout', protectAdminAction, postAdminLogout);
router.get('/admin/state', requireAdmin, getAdminState);
router.use(protectAdminAction, requireAdmin);
router.patch('/units/:unitCode', validateParam('unitCode'), validateBody(forms.unit), patchUnit);
router.put('/payments', validateBody(forms.payment), putPayment);
router.delete('/payments/:unitCode/:monthKey', validateParam('unitCode'), validateMonthParam('monthKey'), deletePayment);
router.put('/expenses', validateBody(forms.expense), putExpense);
router.post('/floors', validateBody(forms.floor), postFloor);
router.patch('/floors/:floorId', validateParam('floorId'), validateBody(forms.floor), patchFloor);
router.delete('/floors/:floorId', validateParam('floorId'), deleteFloor);
router.patch('/settings', validateBody(forms.settings), patchSettings);
router.post('/restore', validateBody(forms.backup), postRestore);

export default router;
