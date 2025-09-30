import { Component } from 'react';
import { EyeIcon, EyeSlashIcon } from "@heroicons/react/24/solid";

class Register extends Component {
	state = {
		showPassword: false,
		showPasswordConfirm: false,
		previewSrc: null,
		birthday: null,
		email: '',
		password: '',
		password_confirm: '',
		account: '',
		phone: '',
		resultMsg: '',
		check: false,
		profile: null,
		headphotoFile: null,
		verify_code: ['', '', '', '', '', ''],
		verifyMsg: '',
		showVerifyInput: false,
		emailVerified: false,
		showAlert: false,
		alertMsg: "",
		errors: {},
		resultMsgType: '',
		submitted: false,
		visible: false,
		regMsg: '',
		showRegMsg: false,
		visible: false,
	};

	// 進入註冊頁的時候加入監聽事件
	componentDidMount() {
		window.addEventListener("beforeunload", this.handleUnload);
		window.addEventListener("popstate", this.handleUnload);
	}

	// 離開註冊頁的時候移除監聽事件
	componentWillUnmount() {
		window.removeEventListener("beforeunload", this.handleUnload);
		window.removeEventListener("popstate", this.handleUnload);
	}

	// 如果已經寄出驗證信，重新整理或是跳出註冊頁，就把資料庫剛剛寄出的email資料整欄刪掉
	// 如果已經註冊成功，就不會刪掉
	handleUnload = (e) => {
		const email = sessionStorage.getItem("tempEmail");
		const submitted = sessionStorage.getItem("submitted") === "true";
		if (email || !submitted) {
			const formData = new FormData();
			formData.append("action", "delete_temp_email");
			formData.append("email", email);
			navigator.sendBeacon("http://localhost:8000/auth.php", formData);
		}
	};

	// 檢查所有必填欄位都有內容而且沒有錯的格式
	isFormValid = () => {
		const { email, account, password, password_confirm, phone, birthday, errors, check } = this.state;
		return (
			email &&
			account &&
			password &&
			password_confirm &&
			phone &&
			birthday &&
			check &&
			Object.values(errors).every((e) => !e)
		);
	};

	// 按註冊按鈕(檢查和傳入資料庫)
	handleSubmit = (e) => {
		e.preventDefault();
		const { email, password, password_confirm, account, phone, birthday, headphotoFile, check } = this.state;
		const errors = {};

		// 檢查
		if (!email) errors.email = "請輸入 Email";
		else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Email格式錯誤！";

		if (!account) errors.account = "請輸入使用者名稱";

		if (!password) errors.password = "請輸入密碼";
		else if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,12}$/.test(password))
			errors.password = "密碼需包含大寫、小寫英文及數字，8至12碼";

		if (!password_confirm) errors.password_confirm = "請再次輸入密碼";
		else if (password && password_confirm && password !== password_confirm)
			errors.password_confirm = "密碼與確認密碼不相符";

		if (!phone) errors.phone = "請輸入手機號碼";
		else if (!/^09\d{8}$/.test(phone)) errors.phone = "手機號碼需為09開頭，共10碼";

		if (!birthday) errors.birthday = "請輸入生日";

		if (check == false) errors.check = "請閱讀條款內容後，勾選同意";

		if (Object.keys(errors).length > 0) {
			this.setState({ errors });
			return;
		}

		const formData = new FormData();
		formData.append('action', 'register');
		formData.append('email', email);
		formData.append('password', password);
		formData.append('account', account);
		formData.append('phone', phone);
		formData.append('birthday', birthday || '');
		if (headphotoFile) formData.append('headphoto', headphotoFile);

		fetch(`http://localhost:8000/auth.php`, {
			method: 'POST',
			body: formData,
			credentials: 'include'
		}).then(async (r) => {
			const text = await r.text();
			let data = null;
			try {
				data = JSON.parse(text);
			} catch (err) {
				const first = text.indexOf('{');
				const last = text.lastIndexOf('}');
				if (first !== -1 && last !== -1 && last > first) {
					try { data = JSON.parse(text.slice(first, last + 1)); } catch (e2) { data = null; }
				}
			}

			if (!data) return console.error('Register response (non-json):', text);

			if (data.status === 1) {
				this.setState({ submitted: true, errors: {}, regMsg: "註冊成功！" });
				sessionStorage.removeItem("tempEmail");
				this.setState({ showRegMsg: true });
				setTimeout(() => this.setState({ visible: true }), 50);
				setTimeout(() => this.setState({ visible: false }), 800);
				setTimeout(() => {
					this.setState({ showRegMsg: false });
					window.location.href = '/login/';
				}, 1000);
			} else {
				this.setState({ resultMsg: data.message || '註冊失敗' });
			}
		}).catch((err) => console.error('Register fetch error:', err));
	};

	// 上傳照片，暫存
	handlePhotoChange = (e) => {
		const file = e.target.files[0];
		if (file) {
			const reader = new FileReader();
			reader.onload = (evt) => {
				this.setState({ previewSrc: evt.target.result });
			};
			reader.readAsDataURL(file);
			this.setState({ headphotoFile: file });
		}
	};

	// 改變輸入內容的同時檢查輸入格式
	handleChange = (e) => {
		const { name, value } = e.target;
		this.setState({ [name]: value }, () => {
			this.validateField(name, value);
		});
	};

	// 隨時檢查格式
	validateField = (name, value) => {
		let error = "";
		switch (name) {
			case "email":
				if (!value) {
					error = "請輸入 Email";
				} else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
					error = "Email格式錯誤！";
				}
				break;

			case "account":
				if (!value) {
					error = "請輸入使用者名稱";
				}
				break;

			case "password":
				if (!value) {
					error = "請輸入密碼";
				} else if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,12}$/.test(value)) {
					error = "密碼需包含大寫、小寫英文及數字，8至12碼";
				}
				break;

			case "password_confirm":
				if (!value) {
					error = "請再次輸入密碼";
				} else if (value !== this.state.password) {
					error = "密碼與確認密碼不相符";
				}
				break;

			case "phone":
				if (!value) {
					error = "請輸入手機號碼";
				} else if (!/^09\d{8}$/.test(value)) {
					error = "手機號碼需為09開頭，共10碼";
				}
				break;

			case "birthday":
				if (!value) {
					error = "請輸入生日";
				}
				break;

			case "check":
				if (!value) {
					error = "請閱讀條款內容後，勾選同意";
				}
				break;

			default:
				break;
		}
		this.setState((prev) => ({
			errors: {
				...prev.errors,
				[name]: error,
			},
		}));
	}

	// 按寄出驗證信按鈕的時候，先在資料庫檢查是不是已經註冊，沒有的話先建立email
	handleSendVerification = () => {
		const { email } = this.state;
		if (!email) {
			this.setState({ resultMsg: "請先輸入 Email", resultMsgType: "error" });
			return;
		}
		this.setState({ resultMsg: "正在寄送驗證信...", resultMsgType: "result" });

		const formData = new FormData();
		formData.append("action", "send_verification");
		formData.append("email", email);

		fetch("http://localhost:8000/auth.php", {
			method: "POST",
			body: formData,
			credentials: "include"
		}).then(async (r) => {
			const text = await r.text();
			let data = null;
			try {
				data = JSON.parse(text);
			} catch (err) {
				console.error("Send verification non-JSON response:", text);
				// 顯示原始回應方便 debug
				this.setState({ resultMsg: text || "伺服器回應無法解析" });
				return;
			}

			if (data.status === 1) {
				this.setState({ resultMsg: "驗證信已寄出，請至信箱收信", resultMsgType: "result", showVerifyInput: true });
				// 設定 email
				sessionStorage.setItem("tempEmail", email);
			} else {
				if (data.message && data.message.includes('Email')) {
					this.setState({
						resultMsg: data.message,
						resultMsgType: 'error'
					});
				} else {
					this.setState({ resultMsg: `${data.status} 寄送失敗` });
				}
			}
		}).catch((err) => {
			console.error("Email verify fetch error:", err);
			this.setState({ resultMsg: "網路錯誤，請稍後再試" });
		});
	};

	// 輸入驗證碼的時候的設定
	handleCodeChange = (index, value) => {
		if (!/^\d*$/.test(value)) return;
		const code = [...this.state.verify_code];
		// 一格只能有一個數字
		code[index] = value.slice(-1);
		this.setState({ verify_code: code }, () => {
			// 輸入一個數字後自動跳到下一格
			if (value && index < 5) {
				const nextInput = document.getElementById(`code-${index + 1}`);
				if (nextInput) nextInput.focus();
			}
		});
	};

	// 按驗證按鈕的時候，傳入後端比對臨時生成的驗證碼
	handleVerifyCode = () => {
		const code = this.state.verify_code.join('');
		if (code.length !== 6) {
			this.setState({ resultMsg: "請輸入完整 6 位數驗證碼" });
			return;
		}

		const formData = new FormData();
		formData.append("action", "verify_code");
		formData.append("email", this.state.email);
		formData.append("verify_code", code);

		fetch("http://localhost:8000/auth.php", {
			method: "POST",
			body: formData,
			credentials: "include"
		}).then(async (r) => {
			const data = await r.json();
			if (data.status === 1) {
				this.setState({ verifyMsg: "驗證成功", resultMsgType: "result", emailVerified: true });
			} else {
				this.setState({ verifyMsg: data.message || "驗證失敗" });
			}
		}).catch(() => {
			this.setState({ verifyMsg: "網路錯誤，請稍後再試" });
		});
	};

	// 強制要求要先驗證email
	handleCheckVerified = (e) => {
		if (!this.state.emailVerified) {
			this.setState({ showAlert: true, alertMsg: "請先驗證 Email 才能填寫此欄位！" });
			setTimeout(() => {
				this.setState({ visible: true });
			}, 50);
			setTimeout(() => {
				this.setState({ visible: false });
			}, 600);
			setTimeout(() => {
				this.setState({ showAlert: false });
			}, 800);
		}
	};

	render() {
		const { showPassword, showPasswordConfirm, previewSrc, birthday, email, password,
			password_confirm, account, phone, resultMsg, verify_code, verifyMsg, showVerifyInput,
			emailVerified, showAlert, alertMsg, errors, resultMsgType, visible, showRegMsg, regMsg } = this.state;

		return (
			<div className='bg-[url(/backgrounds/login_background.png)] bg-cover bg-center min-h-screen w-screen flex justify-center overflow-auto py-5 md:py-10 sm:items-center'>
				{/* alert */}
				{showAlert && (
					<div className="fixed inset-0 flex items-center justify-center z-50">
						{/* 半透明背景遮罩 */}
						<div className="absolute inset-0 bg-black bg-opacity-50">
							<div className={`fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-brown text-white px-4 py-2 rounded shadow-lg z-50 transition duration-300 ease-in-out
								${visible ? 'opacity-100' : 'opacity-0'}`}>
								{alertMsg}
							</div>
						</div>
					</div>
				)}
				{showRegMsg && (
					<div className="fixed inset-0 flex items-center justify-center z-40">
						<div className="absolute inset-0 bg-black bg-opacity-50">
							<div className={`fixed left-1/2 -translate-x-1/2 text-center bg-brown text-white px-10 py-4 rounded-b shadow-lg z-50 transition-transform duration-500 ease-in-out
                            ${visible ? 'translate-y-0' : '-translate-y-full'}`} style={{ top: `calc(var(--header-height)` }}>
								{regMsg}
							</div>
						</div>
					</div>
				)}
				{/* 顯示區 */}
				<div className='bg-[rgba(255,255,255,0.3)] h-fit min-w-[280px] max-w-[600px] mx-10 w-full md:px-2 md:py-5  lg:px-3 lg:py-7 px-4 py-10 gap-1 text-white rounded-radius_10 flex flex-col items-center'>
					<h5 className='text-h6 md:text-h5 mb-4'>建立 Cartélice 帳戶</h5>
					<form id="registerForm" encType="multipart/form-data"
						className='text-h8 sm:text-h8 md:text-h7 flex flex-col items-center max-w-[500px] w-full 
					gap-1 sm:gap-3 md:gap-5' onSubmit={this.handleSubmit} noValidate>
						{/* 大頭照 */}
						<div className='flex flex-col items-center justify-center w-full gap-1 mb-2 sm:mb-0'>
							<img id="preview" className='max-w-[100px] max-h-[100px] sm:max-w-[150px] sm:max-h-[150px] rounded-full mb-2' src={previewSrc || '/icons/headphoto.png'} />
							<span className='btn-login sm:w-[150px] w-full'>上傳照片</span>
							<input type="file" name="headphoto" accept="image/*" id="headphoto" className='hidden' onChange={this.handlePhotoChange} />
						</div>
						{/* 信箱 */}
						<div className='flex flex-col gap-[10px] w-full'>
							<div className="flex flex-col gap-0 w-full">
								<div className="flex gap-2 w-full">
									<div className="flex flex-col gap-0 w-full">
										<label className='label-box flex-1'>
											<span className="whitespace-nowrap">信箱</span>
											<input type="email" name="email" value={email} onChange={this.handleChange}
												placeholder="請輸入Email" required
												className={`text-box ${errors.email ? 'border-red-500' : 'border-beige'}`} />
										</label>
										<span className="text-red-500 text-p text-end h-[8px]">{errors.email || '\u00A0'}</span>
									</div>
									<button type='button' className='btn-login flex-none w-[80px] sm:w-[120px]'
										onClick={this.handleSendVerification}>寄送驗證信</button>
								</div>
								<span className={`text-end text-p ${resultMsgType === 'error' ? "text-red-500" : "text-beige"}`}>{resultMsg}</span>
							</div>
							{showVerifyInput && (
								<div className="flex flex-col gap-2 w-full ">
									<div className="flex gap-2 justify-end items-center">
										<div className="flex gap-1 sm:gap-2 justify-end items-center">
											{verify_code.map((digit, i) => (
												<input key={i} id={`code-${i}`} type="text" maxLength={1} value={digit}
													onChange={(e) => this.handleCodeChange(i, e.target.value)}
													className="w-4 sm:w-5 h-fit text-center border rounded-md text-black" />
											))}
										</div>
										<button type="button" className='btn-login w-[80px] sm:w-[120px]' onClick={this.handleVerifyCode}>驗證</button>
									</div>
									<span className='text-beige text-end text-p'>{verifyMsg}</span>
								</div>
							)}
						</div>
						{/* 使用者資料 */}
						<div className="flex flex-col gap-0 w-full">
							<label className='label-box'>
								<span className="whitespace-nowrap">用戶名</span>
								<input type="text" name="account" value={account} onChange={this.handleChange}
									required className={`text-box ${!emailVerified ? 'bg-white' : 'bg-white'} ${errors.account ? 'border-red-500' : 'border-beige'}`}
									readOnly={!emailVerified} onClick={this.handleCheckVerified} />
							</label>
							<span className="text-red-500 text-p text-end h-[8px]">{errors.account || '\u00A0'}</span>
						</div>
						{/* 生日 */}
						<div className="flex flex-col gap-0 w-full">
							<label className='label-box'>
								<span className="whitespace-nowrap">生日</span>
								<input type="date" name='birthday' required className={`text-box ${!emailVerified ? 'bg-white' : 'bg-white'} ${birthday ? 'text-black' : 'text-beige'} ${errors.birthday ? 'border-red-500' : 'border-beige'}`}
									value={birthday || ''} onChange={this.handleChange} readOnly={!emailVerified} onClick={this.handleCheckVerified} />
							</label>
							<span className="text-red-500 text-p text-end h-[8px]">{errors.birthday || '\u00A0'}</span>
						</div>
						{/* 手機號碼 */}
						<div className="flex flex-col gap-0 w-full">
							<label className='label-box'>
								<span className="whitespace-nowrap">手機號碼</span>
								<input type="tel" name="phone" value={phone} onChange={this.handleChange} className={`text-box ${!emailVerified ? 'bg-white' : 'bg-white'} ${errors.phone ? 'border-red-500' : 'border-beige'}`}
									placeholder="09XXXXXXXX" readOnly={!emailVerified} onClick={this.handleCheckVerified} />
							</label>
							<span className="text-red-500 text-p text-end h-[8px]">{errors.phone || '\u00A0'}</span>
						</div>
						{/* 密碼 */}
						<div className="flex flex-col gap-0 w-full">
							<label className='label-box relative'>
								<span className="whitespace-nowrap">密碼</span>
								<input type={showPassword ? 'text' : 'password'} name="password" value={password} onChange={this.handleChange} required
									className={`text-box pr-8 ${!emailVerified ? 'bg-white' : 'bg-white'} ${errors.password ? 'border-red-500' : 'border-beige'}`}
									placeholder='請填寫大小寫英數字8-12碼' readOnly={!emailVerified} onClick={this.handleCheckVerified} />
								<button type="button" onClick={() => { this.setState({ showPassword: !showPassword }) }}
									className="absolute right-2 top-1/2 -translate-y-1/2 text-brown hover:text-beige transition duration-300 ease-in-out">
									{showPassword ? (<EyeSlashIcon className="w-5 h-5" />) : (<EyeIcon className="w-5 h-5" />)}
								</button>
							</label>
							<span className="text-red-500 text-p text-end h-[8px]">{errors.password || '\u00A0'}</span>
						</div>
						{/* 確認密碼 */}
						<div className="flex flex-col gap-0 w-full">
							<label className='label-box relative'>
								<span className="whitespace-nowrap">確認密碼</span>
								<input type={showPasswordConfirm ? 'text' : 'password'} name="password_confirm" value={password_confirm} onChange={this.handleChange} required
									className={`text-box pr-8 ${!emailVerified ? 'bg-white' : 'bg-white'} ${errors.password_confirm ? 'border-red-500' : 'border-beige'}`}
									placeholder='請填寫與上方相同密碼' readOnly={!emailVerified} onClick={this.handleCheckVerified} />
								<button type="button" onClick={() => this.setState({ showPasswordConfirm: !showPasswordConfirm })}
									className="absolute right-2 top-1/2 -translate-y-1/2 text-brown hover:text-beige transition duration-300 ease-in-out">
									{showPasswordConfirm ? (<EyeSlashIcon className="w-5 h-5" />) : (<EyeIcon className="w-5 h-5" />)}
								</button>
							</label>
							<span className="text-red-500 text-p text-end h-[8px]">{errors.password_confirm || '\u00A0'}</span>
						</div>
						{/* checkbox */}
						<div className="flex flex-col gap-0 w-full items-center">
							<label className='flex w-fit justify-center items-center gap-2'>
								<input type="checkbox" name="check" required className='transition duration-300 ease-in-out'
									onClick={this.handleCheckVerified} checked={this.state.check}
									onChange={(e) => {
										if (!emailVerified) {
											this.handleCheckVerified();
											return;
										} else {
											this.setState({ check: e.target.checked }, () => {
												this.validateField('check', e.target.checked);
											});
										}
									}} />
								<span>
									同意
									<a href="/userTerms" target="_blank" className="link">使用條款</a>
									及
									<a href="/privacyTerms" target="_blank" className="link">隱私條款</a>
								</span>
							</label>
							<span className="text-red-500 text-p text-end h-[8px]">{errors.check || '\u00A0'}</span>
						</div>
						{/* 註冊btn */}
						<button type="submit" onClick={this.handleSubmit}
							className={`btn-login w-full ${!this.isFormValid() ? 'bg-cant_use cursor-not-allowed' : 'bg-michelin'}`}>註冊</button>
					</form>
				</div>
			</div >
		);
	}
}

export default Register;