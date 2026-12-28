import { MapPinIcon, ExternalLinkIcon } from '../common/Icons.jsx';

/** Clean borderless architectural location block. */
export default function LocationCard({ location }) {
  return (
    <div className="ed-loc-pane">
      <div className="ed-pane__head">
        <span className="ed-pane__kicker">লোকেশন</span>
        <h2 className="ed-pane__title">{location.addressBn}</h2>
        <p className="ed-pane__sub">{location.landmarksBn.join(' ')}</p>
      </div>

      <div className="ed-map-wrap">
        <div className="ed-map-wrap__placeholder" aria-hidden="true">
          <MapPinIcon size={22} />
          <span>মনি লজ, নোয়াখালী</span>
        </div>
        <iframe
          title="বিল্ডিংয়ের লোকেশন ম্যাপ"
          src={location.mapEmbedUrl}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          allowFullScreen
        />
      </div>

      <a className="ed-inline-link" href={location.mapLinkUrl} target="_blank" rel="noreferrer">
        <span>গুগল ম্যাপে বড় করে খুলুন</span>
        <ExternalLinkIcon size={14} />
      </a>
    </div>
  );
}
