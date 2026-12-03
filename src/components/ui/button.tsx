import {Slot} from '@radix-ui/react-slot'
import {cva,type VariantProps} from 'class-variance-authority'
import type {ButtonHTMLAttributes} from 'react'
const variants=cva('inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-5 font-semibold transition-colors disabled:opacity-60',{variants:{variant:{default:'bg-[#e4bd60] text-black hover:bg-[#efd18e]',outline:'border border-current bg-transparent'}},defaultVariants:{variant:'default'}})
export function Button({asChild=false,variant,className,...props}:ButtonHTMLAttributes<HTMLButtonElement>&VariantProps<typeof variants>&{asChild?:boolean}){const Component=asChild?Slot:'button';return <Component className={variants({variant,className})} {...props}/>}
