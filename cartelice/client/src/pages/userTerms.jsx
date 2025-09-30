import React from "react";
import { useNavigate } from "react-router-dom";

const BG_URL = "/icons/index0.png"; // 修改路徑

export default function RestaurantPage() {
  const navigate = useNavigate();

  return (
    <main
      className="relative min-h-[100svh] w-full overflow-hidden"
      style={{
        backgroundImage: `url('${BG_URL}')`,
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat",
      }}
    >
      {/* 內容容器 */}
      <div className="relative py-6 px-3 md:py-14 md:px-6">
        {/* 標題移白色字體 */}
        <h1 className="text-center text-[22px] md:text-[30px] tracking-wide text-white mb-6 md:mb-8">
          使用者條款
        </h1>
        <div className="mx-auto max-w-[92vw] md:max-w-[1000px]">
          {/* 卡片 */}
          <div className="rounded-2xl bg-white/70 backdrop-blur-sm ring-1 ring-black/10 shadow-xl font-sans p-6 md:p-10">
            {/* 內文（可滾動） */}
            <div>
              {/* 讓文字寬度與卡片一致 */}
              <ol className="list-decimal pl-4 md:pl-6 text-black/95 space-y-4">
                <li className="leading-relaxed">
                  <p className="text-black text-base md:text-lg">
                    我們如何蒐集您的個人資料 How Do We Collection your Personal Data
                  </p>
                  <p className="mt-1 text-black text-base md:text-lg">
                    個人資料的定義：
                    <br />
                    （a）可單獨識別個人的身份的資訊（例如身份證字號），或（b）與其他資訊結合可間接識別個人的任何資訊（例如：全名＋地址）。我們僅於下列情境蒐集您的個人資料：
                    <br />
                    Personal data refers to any information that can uniquely identify an individual person
                    either (a) on its own (e.g. NRIC No., FIN No.), or (b) when combined with other
                    information (e.g. Full Name + Full Address). We collect your personal data when you:
                  </p>

                  <ul className="mt-3 space-y-2 pl-2 md:pl-4">
                    {[
                      "當您拜訪我們的網站並留下您的聯絡資訊；Visit our websites and leave behind your contact information;",
                      "當您於我們的相關服務或產品處留言或提供回饋；Provide us with feedback on our services or quality of service;",
                      "當透過電子郵件或書面信件與我們溝通；Communicate with us via emails or written correspondences;",
                      "當您提交履歷與求職申請，希冀成為我們的員工；Submit your CV and job application form to us to be our employee;",
                      "提交任何與我們相關的產品或服務的表格；When you submit information relating to any of our products or services;",
                      "當您在我們所營運或擁有的網站上註冊使用帳號、或在使用我們有設置的網站上註冊會員，或在我們的網站內用服務；When you register for or use any of our services on websites owned or operated by us, or when you register as a member of websites owned and/or operated by us, or use services on such websites;",
                      "當您與我們的客服聯繫；When you interact with our customer service officers;",
                      "當您要求我們聯絡您；When you request that we contact you;",
                      "當您使用我們的部分服務，例如訂閱的訂閱服務；When you use some of our services, e.g. our subscription services;",
                      "當您與我們建立任何線上帳戶；When you establish any online accounts with us;",
                      "當您要求我們聯絡您；When you request that we contact you;",
                      "當我們對您的個人資料的蒐集與處理，您予以回應；When you are contacted by, and respond to, our marketing representatives and agents; When you respond to our request for additional Personal Data;",
                      "當您要求被包含在電子郵件或其他管道名單中；When you ask to be included in an email or other mailing lists;",
                      "當您回應我們的促銷訊息與其他活動時；When you respond to our promotions and other initiatives;",
                      "當我們收到業務夥伴與第三方的推薦，例如當您被他們轉介時；When we receive references from business partners and third parties, for example, where you have been referred by them;",
                      "當您基於其他原因向我們提供您的個人資料；When you submit your Personal Data to us for any other reason.",
                    ].map((text, i) => (
                      <li key={i} className="flex">
                        <span className="mt-[7px] mr-2 inline-block h-[6px] w-[6px] rounded-full bg-black/80" />
                        <p className="flex-1 leading-relaxed text-black">{text}</p>
                      </li>
                    ))}
                  </ul>
                </li>
              </ol>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

