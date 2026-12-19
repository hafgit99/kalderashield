/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  X, 
  AlertTriangle, 
  CheckCircle2, 
  Layers 
} from 'lucide-react';
import type { AppNotification, TagDefinition, VaultCustomField, VaultFolder, VaultItem } from '../types';
import { generatePassword } from '../lib/security';
import { recordPasswordHistory } from '../lib/passwordHistory';
import { saveAttachment, getAttachmentBlob } from '../lib/attachments';
import { secureRandomIndex, secureRandomToken } from '../lib/random';
import { MAX_NOTE_LENGTH, validateNoteSecurity } from '../lib/notes';
import { useLanguage } from '../i18n/LanguageContext';
import { VaultFormCategoryTabs, type VaultFormCategory } from './vault-form/VaultFormCategoryTabs';
import { VaultFormGeneralFields } from './vault-form/VaultFormGeneralFields';
import { VaultFormFolderTagsSection } from './vault-form/VaultFormFolderTagsSection';
import { VaultFormLoginFields } from './vault-form/VaultFormLoginFields';
import { VaultFormCardFields } from './vault-form/VaultFormCardFields';
import { VaultFormIdentityFields } from './vault-form/VaultFormIdentityFields';
import { VaultFormPasskeyFields } from './vault-form/VaultFormPasskeyFields';
import { VaultFormNoteFields } from './vault-form/VaultFormNoteFields';
import { VaultFormCustomFieldsSection } from './vault-form/VaultFormCustomFieldsSection';
import { VaultFormAttachmentSection } from './vault-form/VaultFormAttachmentSection';
import { Modal } from './ui/Modal';
import { Button } from './ui/Button';

interface VaultFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (item: VaultItem) => void | Promise<void>;
  editingItem: VaultItem | null;
  onNotify?: (notification: AppNotification) => void;
  folders?: VaultFolder[];
  tags?: TagDefinition[];
}

export default function VaultFormModal({
  isOpen,
  onClose,
  onSave,
  editingItem,
  onNotify,
  folders = [],
  tags = [],
}: VaultFormModalProps) {
  const { t } = useLanguage();

  // Category Selector Strategy
  const [category, setCategory] = useState<VaultFormCategory>('login');
  
  // Basic & Login States
  const [title, setTitle] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [url, setUrl] = useState('');
  const [totpSecret, setTotpSecret] = useState('');
  const [notes, setNotes] = useState('');
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);

  // Credit Card States
  const [cardholderName, setCardholderName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [cardPin, setCardPin] = useState('');

  // Identity States
  const [idNumber, setIdNumber] = useState('');
  const [idFullName, setIdFullName] = useState('');
  const [idBirthDate, setIdBirthDate] = useState('');
  const [idExpiryDate, setIdExpiryDate] = useState('');
  const [idGender, setIdGender] = useState('Male');

  // Passkey States
  const [passkeyService, setPasskeyService] = useState('');
  const [passkeyPrivateExponent, setPasskeyPrivateExponent] = useState('');
  const [passkeyPublicId, setPasskeyPublicId] = useState('');

  // 5.3 Tags & Organisation States
  const [folderId, setFolderId] = useState('');
  const [itemTags, setItemTags] = useState<string[]>([]);
  const [additionalUrls, setAdditionalUrls] = useState<string[]>([]);
  const [customFields, setCustomFields] = useState<VaultCustomField[]>([]);
  const [totpRecoveryCodes, setTotpRecoveryCodes] = useState<string[]>([]);

  // File Attachment States
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  
  // Existing attachment tracking
  const [existingAttachment, setExistingAttachment] = useState<{
    id: string;
    name: string;
    size: number;
    type: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const prevOpenRef = useRef(false);
  const prevEditingItemRef = useRef<VaultItem | null>(null);

  // Synchronize state only when modal opens or editingItem changes
  useEffect(() => {
    if (!isOpen) {
      prevOpenRef.current = false;
      return;
    }

    const isJustOpening = !prevOpenRef.current && isOpen;
    const isItemChanged = prevEditingItemRef.current !== editingItem;

    if (isJustOpening || isItemChanged) {
      prevOpenRef.current = true;
      prevEditingItemRef.current = editingItem;

      if (editingItem) {
        setCategory(editingItem.category || 'login');
        setTitle(editingItem.title || '');
        setUsername(editingItem.username || '');
        setPassword(editingItem.password || '');
        setUrl(editingItem.url || '');
        setTotpSecret(editingItem.totpSecret || '');
        setNotes(editingItem.notes || '');

        // Cards
        setCardholderName(editingItem.cardholderName || '');
        setCardNumber(editingItem.cardNumber || '');
        setCardExpiry(editingItem.cardExpiry || '');
        setCardCvv(editingItem.cardCvv || '');
        setCardPin(editingItem.cardPin || '');

        // Identity
        setIdNumber(editingItem.idNumber || '');
        setIdFullName(editingItem.idFullName || '');
        setIdBirthDate(editingItem.idBirthDate || '');
        setIdExpiryDate(editingItem.idExpiryDate || '');
        setIdGender(editingItem.idGender || 'Male');

        // Passkey
        setPasskeyService(editingItem.passkeyService || '');
        setPasskeyPrivateExponent(editingItem.passkeyPrivateExponent || '');
        setPasskeyPublicId(editingItem.passkeyPublicId || '');

        // Attachment
        if (editingItem.attachmentId) {
          setExistingAttachment({
            id: editingItem.attachmentId,
            name: editingItem.attachmentName || t('vaultForm.attachment.fallbackName'),
            size: editingItem.attachmentSize || 0,
            type: editingItem.attachmentType || 'application/octet-stream'
          });
        } else {
          setExistingAttachment(null);
        }

        setFolderId(editingItem.folderId || '');
        setItemTags(editingItem.tags || []);
        setAdditionalUrls(editingItem.additionalUrls || []);
        setCustomFields(editingItem.customFields || []);
        setTotpRecoveryCodes(editingItem.totpRecoveryCodes || []);
      } else {
        // Clean start for new items
        setCategory('login');
        setTitle('');
        setUsername('');
        setPassword('');
        setUrl('');
        setTotpSecret('');
        setNotes('');

        setCardholderName('');
        setCardNumber('');
        setCardExpiry('');
        setCardCvv('');
        setCardPin('');

        setIdNumber('');
        setIdFullName('');
        setIdBirthDate('');
        setIdExpiryDate('');
        setIdGender('Male');

        setPasskeyService('');
        setPasskeyPrivateExponent('');
        setPasskeyPublicId('');

        setExistingAttachment(null);
        setFolderId('');
        setItemTags([]);
        setAdditionalUrls([]);
        setCustomFields([]);
        setTotpRecoveryCodes([]);
      }

      // Clear selected temporary files and error messages on reopen
      setSelectedFile(null);
      setIsUploading(false);
      setUploadProgress(0);
      setErrorMessage(null);
    }
  }, [editingItem, isOpen]);

  if (!isOpen) return null;

  const handleAutoGenerate = () => {
    const strongPw = generatePassword({
      length: 18,
      uppercase: true,
      lowercase: true,
      numbers: true,
      symbols: true,
    });
    setPassword(strongPw);
  };

  const handleAutoGeneratePrivateExponent = () => {
    const chars = '0123456789ABCDEFabcdef';
    let hex = '';
    for (let i = 0; i < 64; i++) {
      hex += chars[secureRandomIndex(chars.length)];
    }
    setPasskeyPrivateExponent(hex);
  };

  // Handle Drag & Drop behavior
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      handleFileSelected(files[0]!);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      handleFileSelected(files[0]!);
    }
  };

  const handleFileSelected = (file: File) => {
    setErrorMessage(null);
    // Limit to 250MB
    const limit = 250 * 1024 * 1024;
    if (file.size > limit) {
      setErrorMessage(t('vaultForm.attachment.fileTooLarge'));
      return;
    }
    setSelectedFile(file);
  };

  const handleRemoveSelectedFile = () => {
    setSelectedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleRemoveExistingAttachment = () => {
    setExistingAttachment(null);
  };

  const handleDownloadExistingAttachment = async () => {
    if (!existingAttachment) return;
    try {
      const result = await getAttachmentBlob(existingAttachment.id);
      if (result) {
        const url_dl = URL.createObjectURL(result.blob);
        const link = document.createElement('a');
        link.href = url_dl;
        link.download = result.name;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url_dl);
      } else {
        onNotify?.({
          title: t('vaultForm.attachment.notFoundTitle'),
          message: t('vaultForm.attachment.notFoundMessage'),
          type: 'warning',
        });
      }
    } catch (e) {
      console.error(e);
      onNotify?.({
        title: t('vaultForm.attachment.openFailedTitle'),
        message: t('vaultForm.attachment.openFailedMessage'),
        type: 'danger',
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    // Dynamic field validation per category
    if (!title.trim()) {
      setErrorMessage(t('vaultForm.validation.titleRequired'));
      return;
    }

    // N-1: the note length limit is enforced here, visibly, instead of by the
    // sanitizer slicing the text. Saving 100,001 characters silently would lose
    // the user's data with nothing on screen saying so.
    const noteCheck = validateNoteSecurity(notes);
    if (!noteCheck.valid && noteCheck.code === 'too-long') {
      setErrorMessage(t('vaultForm.validation.notesTooLong', { limit: MAX_NOTE_LENGTH }));
      return;
    }

    setIsUploading(true);
    let attachmentIdToSave = existingAttachment?.id || undefined;
    let attachmentNameToSave = existingAttachment?.name || undefined;
    let attachmentSizeToSave = existingAttachment?.size || undefined;
    let attachmentTypeToSave = existingAttachment?.type || undefined;

    // Save attachment in IndexedDB if selected
    if (selectedFile) {
      try {
        const newAttachmentId = secureRandomToken(9);
        await saveAttachment(newAttachmentId, selectedFile, (percent) => {
          setUploadProgress(percent);
        });
        attachmentIdToSave = newAttachmentId;
        attachmentNameToSave = selectedFile.name;
        attachmentSizeToSave = selectedFile.size;
        attachmentTypeToSave = selectedFile.type || 'application/octet-stream';
      } catch (err) {
        console.error(err);
        setErrorMessage(t('vaultForm.attachment.encryptFailed'));
        setIsUploading(false);
        return;
      }
    } else if (!existingAttachment) {
      // If user deleted the existing attachment
      attachmentIdToSave = undefined;
      attachmentNameToSave = undefined;
      attachmentSizeToSave = undefined;
      attachmentTypeToSave = undefined;
    }

    const normalizedCardNumber = cardNumber.replace(/\s+/g, '');
    const normalizedPasskeyPublicId = passkeyPublicId.trim();
    const normalizedIdNumber = idNumber.trim();
    const cleanedAdditionalUrls = additionalUrls.map((u) => u.trim()).filter((u) => u.length > 0);
    const cleanedCustomFields = customFields
      .map((field) => ({
        ...field,
        label: field.label.trim(),
        value: field.value.trim(),
      }))
      .filter((field) => field.label.length > 0 || field.value.length > 0);
    const cleanedRecoveryCodes = totpRecoveryCodes.map((c) => c.trim()).filter((c) => c.length > 0);
    const preservedAttachments = editingItem?.attachments?.filter(
      (att) => att.id && att.id !== editingItem.attachmentId,
    );

    // Prepare unified safe schema payload
    const itemData: VaultItem = {
      id: editingItem?.id || '',
      title: title.trim(),
      username: category === 'login'
        ? username.trim()
        : category === 'card'
          ? normalizedCardNumber
          : category === 'passkey'
            ? (normalizedPasskeyPublicId || (editingItem?.passkeyCredentialId ? (editingItem.passkeyUserName || editingItem.username || '') : ''))
            : normalizedIdNumber,
      password,
      url: url.trim(),
      ...(cleanedAdditionalUrls.length > 0 ? { additionalUrls: cleanedAdditionalUrls } : {}),
      totpSecret: totpSecret.trim(),
      ...(cleanedRecoveryCodes.length > 0 ? { totpRecoveryCodes: cleanedRecoveryCodes } : {}),
      notes: notes.trim(),
      ...(cleanedCustomFields.length > 0 ? { customFields: cleanedCustomFields } : {}),
      createdAt: editingItem?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      category,
      favorite: editingItem?.favorite || false,
      passwordHistory: editingItem
        ? recordPasswordHistory(editingItem.passwordHistory, editingItem.password, password)
        : undefined,

      // Card Fields
      cardholderName: cardholderName.trim(),
      cardNumber: normalizedCardNumber,
      cardExpiry: cardExpiry.trim(),
      cardCvv: cardCvv.trim(),
      cardPin: cardPin.trim(),

      // Identity Fields
      idNumber: normalizedIdNumber,
      idFullName: idFullName.trim(),
      idBirthDate: idBirthDate.trim(),
      idExpiryDate: idExpiryDate.trim(),
      idGender,

      // Passkey Fields (manual secure keys)
      passkeyService: passkeyService.trim(),
      passkeyPrivateExponent: passkeyPrivateExponent.trim(),
      passkeyPublicId: normalizedPasskeyPublicId,

      // Preserve WebAuthn Passkey Fields when editing an existing WebAuthn item
      ...(editingItem?.passkeyCredentialId ? {
        passkeyCredentialId: editingItem.passkeyCredentialId,
        passkeyPublicKey: editingItem.passkeyPublicKey,
        passkeyRpId: editingItem.passkeyRpId,
        passkeyRpName: editingItem.passkeyRpName,
        passkeyUserName: editingItem.passkeyUserName,
        passkeyUserHandle: editingItem.passkeyUserHandle,
        passkeyAlgorithm: editingItem.passkeyAlgorithm,
        passkeySignCount: editingItem.passkeySignCount,
        passkeyAttachment: editingItem.passkeyAttachment,
        passkeyTransports: editingItem.passkeyTransports,
        passkeyCreatedAt: editingItem.passkeyCreatedAt,
        passkeyLastUsedAt: editingItem.passkeyLastUsedAt,
        passkeyProviderKind: editingItem.passkeyProviderKind,
        passkeyPrivateKeyBundle: editingItem.passkeyPrivateKeyBundle,
      } : {}),

      // Attachments linking
      attachmentId: attachmentIdToSave,
      attachmentName: attachmentNameToSave,
      attachmentSize: attachmentSizeToSave,
      attachmentType: attachmentTypeToSave,
      ...(preservedAttachments && preservedAttachments.length > 0
        ? { attachments: preservedAttachments }
        : {}),

      // 5.3 Tags & Organisation
      folderId: folderId || undefined,
      tags: itemTags.length > 0 ? itemTags : undefined,
    };

    // Y-21: await persistence — a rejected save (quota, crypto, storage)
    // must keep the modal open, surface the error, and never silently drop
    // the entry the user just typed.
    try {
      await onSave(itemData);
      onClose();
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : t('vaultForm.saveFailed'));
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <Modal open={isOpen} onClose={onClose} zIndex={100} className="safe-modal">
      {/* `vh` first, `dvh` only where the WebView understands it: on an old
          Android WebView `dvh` is invalid, the max-height is dropped, the panel
          grows past the screen and the inner scroll area never appears. This is
          the v7.2.2 F-Droid freeze report. */}
      <div className="w-full max-w-3xl max-h-[calc(100vh-56px)] supports-[height:100dvh]:max-h-[calc(100dvh-56px)] sm:max-h-[calc(100vh-env(safe-area-inset-top)-env(safe-area-inset-bottom)-24px)] sm:supports-[height:100dvh]:max-h-[calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom)-24px)] surface-panel surface-panel-highlight rounded-2xl overflow-hidden custom-shadow relative flex flex-col">

        {/* Form Modal Header */}
        <div className="flex justify-between items-center px-4 sm:px-6 py-3.5 sm:py-4 border-b border-outline-variant/15 bg-surface-lowest/60 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-brand-primary/15 border border-brand-primary/25 flex items-center justify-center text-brand-primary shrink-0">
              <Layers className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display font-extrabold text-base text-on-surface tracking-tight truncate">
                {editingItem ? t('vaultForm.title.edit') : t('vaultForm.title.create')}
              </h3>
              <p className="hidden sm:block text-[11px] text-on-surface-variant leading-relaxed truncate">{t('vaultForm.subtitle')}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            title={t('vaultForm.close')}
            className="p-2 rounded-lg hover:bg-surface-high text-on-surface-variant hover:text-on-surface transition-all cursor-pointer border border-transparent hover:border-outline-variant/20 focus:outline-none"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <VaultFormCategoryTabs
          category={category}
          onCategoryChange={setCategory}
        />

        {/* Global Error Banner */}
        {errorMessage && (
          <div className="mx-4 sm:mx-6 mt-3 sm:mt-4 p-3.5 bg-brand-error/10 border border-brand-error/20 rounded-xl flex items-start gap-3 text-brand-error text-xs shrink-0">
            <AlertTriangle className="w-4.5 h-4.5 shrink-0 text-red-400 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col">
          <div className="flex-1 min-h-0 overflow-y-auto scrollbar-hide p-4 sm:p-5 space-y-3.5 sm:space-y-4">

          <VaultFormGeneralFields
            title={title}
            url={url}
            onTitleChange={setTitle}
            onUrlChange={setUrl}
            additionalUrls={additionalUrls}
            onAdditionalUrlsChange={setAdditionalUrls}
          />

          {/* Folder & Tags Section */}
          <VaultFormFolderTagsSection
            folderId={folderId}
            onFolderIdChange={setFolderId}
            folders={folders}
            itemTags={itemTags}
            onItemTagsChange={setItemTags}
            tags={tags}
          />

          {/* Category-Specific Form Fields */}
          {category === 'login' && (
            <VaultFormLoginFields
              username={username}
              onUsernameChange={setUsername}
              password={password}
              onPasswordChange={setPassword}
              isPasswordVisible={isPasswordVisible}
              onTogglePasswordVisibility={() => setIsPasswordVisible(!isPasswordVisible)}
              onAutoGeneratePassword={handleAutoGenerate}
              totpSecret={totpSecret}
              onTotpSecretChange={setTotpSecret}
              totpRecoveryCodes={totpRecoveryCodes}
              onTotpRecoveryCodesChange={setTotpRecoveryCodes}
            />
          )}

          {category === 'card' && (
            <VaultFormCardFields
              cardholderName={cardholderName}
              onCardholderNameChange={setCardholderName}
              cardNumber={cardNumber}
              onCardNumberChange={setCardNumber}
              cardExpiry={cardExpiry}
              onCardExpiryChange={setCardExpiry}
              cardCvv={cardCvv}
              onCardCvvChange={setCardCvv}
              cardPin={cardPin}
              onCardPinChange={setCardPin}
            />
          )}

          {category === 'passkey' && (
            <VaultFormPasskeyFields
              passkeyService={passkeyService}
              onPasskeyServiceChange={setPasskeyService}
              passkeyPublicId={passkeyPublicId}
              onPasskeyPublicIdChange={setPasskeyPublicId}
              passkeyPrivateExponent={passkeyPrivateExponent}
              onPasskeyPrivateExponentChange={setPasskeyPrivateExponent}
              onAutoGeneratePrivateExponent={handleAutoGeneratePrivateExponent}
            />
          )}

          {category === 'identity' && (
            <VaultFormIdentityFields
              idNumber={idNumber}
              onIdNumberChange={setIdNumber}
              idFullName={idFullName}
              onIdFullNameChange={setIdFullName}
              idBirthDate={idBirthDate}
              onIdBirthDateChange={setIdBirthDate}
              idExpiryDate={idExpiryDate}
              onIdExpiryDateChange={setIdExpiryDate}
              idGender={idGender}
              onIdGenderChange={setIdGender}
            />
          )}

          {/* Secure Notes + 250MB Embedded File Encryption */}
          <div className={category === 'secure_note' ? 'grid grid-cols-1 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-4 items-stretch' : 'grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch'}>
            <VaultFormNoteFields
              category={category}
              notes={notes}
              onNotesChange={setNotes}
            />

            <VaultFormAttachmentSection
              isUploading={isUploading}
              uploadProgress={uploadProgress}
              existingAttachment={existingAttachment}
              selectedFile={selectedFile}
              fileInputRef={fileInputRef}
              onFileChange={handleFileChange}
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onRemoveSelectedFile={handleRemoveSelectedFile}
              onRemoveExistingAttachment={handleRemoveExistingAttachment}
              onDownloadExistingAttachment={handleDownloadExistingAttachment}
            />
          </div>

          {/* Custom Fields Section */}
          <VaultFormCustomFieldsSection
            fields={customFields}
            onChange={setCustomFields}
          />
          </div>

          {/* Footer Action buttons row */}
          <div className="shrink-0 flex justify-end gap-3 px-4 sm:px-6 py-3.5 sm:py-4 border-t border-outline-variant/15 bg-surface-lowest/95 backdrop-blur-md safe-bottom">
            <Button
              type="button"
              onClick={onClose}
              disabled={isUploading}
              variant="secondary"
              size="md"
            >
              {t('vaultForm.footer.cancel')}
            </Button>
            <Button
              data-testid="vault-item-save-button"
              type="submit"
              disabled={isUploading}
              variant="primary"
              size="md"
              loading={isUploading}
            >
              {isUploading ? (
                <span>{t('vaultForm.footer.processing')}</span>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{t('vaultForm.footer.save')}</span>
                </>
              )}
            </Button>
          </div>

        </form>
      </div>
    </Modal>
  );
}
