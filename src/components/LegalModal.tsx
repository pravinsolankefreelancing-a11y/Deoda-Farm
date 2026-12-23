import { X } from 'lucide-react';
import { Language } from '../types';

export type LegalModalType = 'privacy' | 'terms';

interface LegalModalProps {
  type: LegalModalType;
  projectName: string;
  phoneNumber: string;
  onClose: () => void;
  lang: Language;
}

export function LegalModal({ type, projectName, phoneNumber, onClose, lang }: LegalModalProps) {
  const isPrivacy = type === 'privacy';
  const isMr = lang === 'mr';

  const title = isPrivacy
    ? isMr
      ? 'गोपनीयता धोरण'
      : 'Privacy Policy'
    : isMr
      ? 'अटी व शर्ती'
      : 'Terms & Conditions';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#172B25]/70 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
    >
      <div
        className="w-full max-w-xl max-h-[85vh] flex flex-col bg-[#F5F3ED] border border-[#DDD5C7] rounded-2xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[#DDD5C7] bg-white">
          <h2 id="legal-modal-title" className="font-display text-xl text-[#172B25]">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-10 h-10 rounded-full border border-[#DDD5C7] text-[#333B35] hover:border-[#172B25] hover:text-[#172B25] flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-6 space-y-4 text-sm text-[#333B35] leading-relaxed">
          {isPrivacy ? (
            <>
              <p>
                {isMr
                  ? `${projectName} वर तुम्ही सादर केलेली माहिती (नाव, मोबाईल क्रमांक, ईमेल, भेटीची तारीख आणि संदेश) केवळ साइट व्हिजिट नियोजन, भूखंड उपलब्धता आणि तुमच्या चौकशीला प्रतिसाद देण्यासाठी वापरली जाते.`
                  : `Information you submit on ${projectName} (such as your name, mobile number, email, preferred visit date, and message) is used solely to coordinate site visits, confirm plot availability, and respond to your enquiry.`}
              </p>
              <p>
                {isMr
                  ? 'आम्ही तुमचा वैयक्तिक डेटा इतर बाह्य जाहिरातदारांना विकत नाही. चौकशीच्या नोंदणीसाठी आणि पाठपुराव्यासाठी आमच्या विक्री व्यवस्थापन प्रणालीत (CRM) सुरक्षितपणे जतन केली जाऊ शकते.'
                  : 'We do not sell your personal information to third-party advertisers. Submitted enquiries may be securely recorded in our sales management system (CRM) strictly for timely follow-up.'}
              </p>
              <p>
                {isMr
                  ? `तुमची माहिती दुरुस्त करण्यासाठी किंवा हटवण्यासाठी कृपया आमच्या विक्री कार्यालयाशी संपर्क साधा: ${phoneNumber}.`
                  : `To update or request deletion of your enquiry details, please contact our sales desk directly at ${phoneNumber}.`}
              </p>
            </>
          ) : (
            <>
              <p>
                {isMr
                  ? `या संकेतस्थळावरील वास्तुकला चित्रे व ३डी दृश्ये ही संकल्पनात्मक (Illustrative Renders) आहेत. प्रत्यक्ष विकास, उद्यान व पायाभूत सुविधा मंजूर नगररचना योजना व कराराप्रमाणे राहतील.`
                  : `Architectural visuals and 3D renders displayed on this website are illustrative representations. Actual site development, landscaping, and amenities remain subject to sanctioned town-planning approvals and final sale agreements.`}
              </p>
              <p>
                {isMr
                  ? 'भूखंडांचे क्षेत्रफळ आणि मोजमापे मूळ मंजूर CAD नकाशावरून (गट क्र. १८ भाग) घेतली आहेत. कोणताही आर्थिक निर्णय किंवा बुकिंग करण्यापूर्वी कृपया थेट उपलब्धता, दर, कायदेशीर कागदपत्रे आणि महारिरा (MahaRERA) तपशिलांची खात्री करा.'
                  : 'Plot areas and dimensions are referenced from the sanctioned CAD layout plan (Gut No. 18 pt). Please confirm live availability, pricing, legal documentation, and applicable MahaRERA registration details with our sales desk prior to booking.'}
              </p>
              <p>
                {isMr
                  ? 'अंदाजे EMI व बजेट कॅल्क्युलेटर केवळ प्राथमिक मार्गदर्शनासाठी आहे; प्रत्यक्ष कर्ज अटी व व्याजदर बँकेवर अवलंबून असतील.'
                  : 'The budget and EMI calculator provides indicative estimates only. Actual loan eligibility, tenure, and interest rates are determined by your lending institution.'}
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
