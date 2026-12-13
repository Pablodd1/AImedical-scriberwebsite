import nodemailer from 'nodemailer';

export const user = process.env.GMAIL_USER?.trim() || 'jasmelacosta@gmail.com';
export function mailer(){
  return nodemailer.createTransport({
    host:'smtp.gmail.com', port:465, secure:true,
    auth:{user,pass:process.env.GMAIL_APP_PASSWORD?.trim().replace(/^["']|["']$/g,'').replace(/\s/g,'')},
    connectionTimeout:5000, greetingTimeout:5000, socketTimeout:8000
  });
}
export function reason(error){
  return error?.code==='EAUTH'?'Authentication rejected':
    ['ETIMEDOUT','ESOCKET','ECONNECTION','EDNS'].includes(error?.code)?'Connection failed':'Mail error';
}
