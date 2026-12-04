import type { Metadata } from 'next'
import CustomerSurvey from './CustomerSurvey'
export const metadata:Metadata={title:'Bli med å forme RE:MIND',robots:{index:false,follow:false},referrer:'no-referrer'}
export default function SurveyPage(){return <CustomerSurvey/>}
