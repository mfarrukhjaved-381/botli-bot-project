import React, { useEffect, useState } from 'react';
import { Link } from 'wouter';

export default function EmailVerifiedPage() {
  const [status, setStatus] = useState<'success' | 'error' | 'loading'>('loading');
  const [message, setMessage] = useState<string>('');
  const [isNewUser, setIsNewUser] = useState<boolean>(false);

  useEffect(() => {
    // Get the query parameters from the URL
    const urlParams = new URLSearchParams(window.location.search);
    const successParam = urlParams.get('success');
    const errorParam = urlParams.get('error');
    const adminParam = urlParams.get('admin');
    const newUserParam = urlParams.get('new');
    
    // Check if this is a newly verified user
    if (newUserParam === 'true') {
      setIsNewUser(true);
    }

    // Set the status based on query parameters
    if (successParam === 'true') {
      setStatus('success');
      setMessage(adminParam === 'true' 
        ? 'Your email has been successfully verified (special admin bypass).' 
        : 'Your email has been successfully verified.');
    } else if (errorParam) {
      setStatus('error');
      switch (errorParam) {
        case 'token-invalid':
          setMessage('The verification token is invalid. Please request a new verification email.');
          break;
        case 'token-expired':
          setMessage('The verification token has expired. Please request a new verification email.');
          break;
        case 'user-not-found':
          setMessage('User not found. Please contact support if you believe this is an error.');
          break;
        case 'already-verified':
          setMessage('Your email is already verified. You can proceed to login.');
          break;
        case 'no-token':
          setMessage('No verification token provided. Please use the link from your verification email.');
          break;
        case 'internal':
          setMessage('An internal error occurred. Please try again later or contact support.');
          break;
        default:
          setMessage(`Verification failed: ${errorParam}`);
      }
    } else {
      // No parameters - likely direct navigation to the page
      setStatus('error');
      setMessage('No verification parameters found. Please use the link from your verification email.');
    }
  }, []);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-4 bg-gray-50">
      <div className="w-full max-w-md p-8 space-y-6 bg-white rounded-lg shadow-lg">
        <h1 className="text-2xl font-bold text-center text-gray-800">
          Botli Email Verification
        </h1>
        
        {status === 'loading' && (
          <div className="flex flex-col items-center space-y-4">
            <div className="w-12 h-12 border-4 border-t-blue-500 border-b-gray-200 border-l-gray-200 border-r-gray-200 rounded-full animate-spin"></div>
            <p className="text-center text-gray-600">Verifying your email...</p>
          </div>
        )}
        
        {status === 'success' && (
          <div className="space-y-4">
            <div className="flex justify-center">
              <div className="w-16 h-16 flex items-center justify-center rounded-full bg-green-100">
                <svg className="w-10 h-10 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                </svg>
              </div>
            </div>
            <p className="text-center text-gray-700">{message}</p>
            <div className="pt-4 flex justify-center space-x-4">
              {isNewUser ? (
                <>
                  <p className="mb-2 text-center text-green-600 font-medium">It's your first time here! Let's get you set up.</p>
                  <Link href="/auth?onboarding=true" className="px-6 py-2 text-white bg-blue-600 rounded-md hover:bg-blue-700 transition duration-300">
                    Log In & Start Onboarding
                  </Link>
                </>
              ) : (
                <Link href="/auth" className="px-6 py-2 text-white bg-blue-600 rounded-md hover:bg-blue-700 transition duration-300">
                  Log In
                </Link>
              )}
            </div>
          </div>
        )}
        
        {status === 'error' && (
          <div className="space-y-4">
            <div className="flex justify-center">
              <div className="w-16 h-16 flex items-center justify-center rounded-full bg-red-100">
                <svg className="w-10 h-10 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path>
                </svg>
              </div>
            </div>
            <p className="text-center text-gray-700">{message}</p>
            <div className="pt-4 flex flex-col sm:flex-row justify-center space-y-3 sm:space-y-0 sm:space-x-4">
              <Link href="/auth" className="sm:order-2 px-6 py-2 text-center text-white bg-blue-600 rounded-md hover:bg-blue-700 transition duration-300">
                Log In
              </Link>
              <Link href="/auth?mode=request-verification" className="sm:order-1 px-6 py-2 text-center text-gray-700 bg-gray-200 rounded-md hover:bg-gray-300 transition duration-300">
                Resend Verification
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}