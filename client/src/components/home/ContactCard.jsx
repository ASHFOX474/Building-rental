import { useState } from 'react';
import { formatPhoneBn } from '../../lib/bangla.js';
import {
  PhoneIcon,
  WhatsAppIcon,
  CopyIcon,
  CheckIcon,
} from '../common/Icons.jsx';

/** Compact cinematic contact block with 01815023898 as main number. */
export default function ContactCard({ contact, hasVacancy = true }) {
  const [copiedPhone, setCopiedPhone] = useState('');

  const mainPhone = contact.phone || '01815023898';
  const altPhone = contact.phoneSecondary || '';
  const waNum = contact.whatsapp || '8801815023898';

  const waText = hasVacancy
    ? 'আসসালামু আলাইকুম, আমি ওয়েবসাইটে মনি লজের টু-লেট দেখেছি। খালি ফ্ল্যাটটি সরাসরি দেখতে চাচ্ছি।'
    : 'আসসালামু আলাইকুম, আমি মনি লজ সম্পর্কে কিছু তথ্য জানতে চাচ্ছি।';

  const waUrl = `https://wa.me/${waNum}?text=${encodeURIComponent(waText)}`;
  const primaryBn = formatPhoneBn(mainPhone);
  const secondaryBn = altPhone ? formatPhoneBn(altPhone) : null;

  const handleCopy = async (rawNumber) => {
    try {
      await navigator.clipboard.writeText(rawNumber);
      setCopiedPhone(rawNumber);
      setTimeout(() => setCopiedPhone(''), 2000);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="ed-contact-pane">
      <div className="ed-pane__head">
        <span className="ed-pane__kicker">সরাসরি যোগাযোগ</span>
        <h2 className="ed-pane__title">
          {hasVacancy ? 'ফ্ল্যাট ভিজিট ও তথ্যের জন্য' : 'যেকোনো তথ্যের জন্য'}
        </h2>
        <p className="ed-pane__sub">
          {contact.personBn} · প্রতিদিন সকাল ৯টা থেকে রাত ৯টার মধ্যে ফোনে বা হোয়াটসঅ্যাপে যোগাযোগ করুন।
        </p>
      </div>

      <div className="ed-phone-stack">
        <div className="ed-phone-line">
          <div className="ed-phone-line__left">
            <span className="ed-phone-line__tag">প্রধান নম্বর</span>
            <a href={`tel:${mainPhone}`} className="ed-phone-line__num">
              {primaryBn}
            </a>
          </div>
          <button
            type="button"
            className={`ed-copy-chip ${copiedPhone === mainPhone ? 'ed-copy-chip--done' : ''}`}
            onClick={() => handleCopy(mainPhone)}
            aria-label={`নম্বর কপি করুন: ${primaryBn}`}
          >
            {copiedPhone === mainPhone ? <CheckIcon size={12} /> : <CopyIcon size={12} />}
            <span>{copiedPhone === mainPhone ? 'কপি হয়েছে' : 'কপি'}</span>
          </button>
        </div>

        {secondaryBn && (
          <div className="ed-phone-line ed-phone-line--alt">
            <div className="ed-phone-line__left">
              <span className="ed-phone-line__tag ed-phone-line__tag--alt">বিকল্প</span>
              <a href={`tel:${altPhone}`} className="ed-phone-line__num">
                {secondaryBn}
              </a>
            </div>
            <button
              type="button"
              className={`ed-copy-chip ${
                copiedPhone === altPhone ? 'ed-copy-chip--done' : ''
              }`}
              onClick={() => handleCopy(altPhone)}
              aria-label={`নম্বর কপি করুন: ${secondaryBn}`}
            >
              {copiedPhone === altPhone ? <CheckIcon size={12} /> : <CopyIcon size={12} />}
              <span>{copiedPhone === altPhone ? 'কপি হয়েছে' : 'কপি'}</span>
            </button>
          </div>
        )}
      </div>

      <div className="ed-contact-ctas">
        <a className="ed-cta ed-cta--gold" href={`tel:${mainPhone}`}>
          <PhoneIcon size={14} />
          <span>কল করুন</span>
        </a>
        <a className="ed-cta ed-cta--wa" href={waUrl} target="_blank" rel="noreferrer">
          <WhatsAppIcon size={15} />
          <span>হোয়াটসঅ্যাপ মেসেজ</span>
        </a>
      </div>
    </div>
  );
}
