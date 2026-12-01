import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin'
import { CustomEase } from 'gsap/CustomEase'
import { useGSAP } from '@gsap/react'

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText, DrawSVGPlugin, CustomEase)

// Signature easing shared with the CSS `--ease-luxury` curve.
CustomEase.create('luxury', 'M0,0 C0.22,1 0.36,1 1,1')

export { gsap, ScrollTrigger, SplitText, useGSAP }
