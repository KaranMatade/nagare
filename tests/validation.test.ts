import {describe,it,expect} from 'vitest'
import {phoneSchema,safeNext} from '../src/lib/validation'
describe('enrollment validation',()=>{
 it.each(['9876543210','+91 98765 43210','919876543210'])('normalizes %s',value=>expect(phoneSchema.parse(value)).toBe('+919876543210'))
 it.each(['12345','+441234567890','9000000000x'])('rejects %s',value=>expect(phoneSchema.safeParse(value).success).toBe(false))
 it('retains local claims and confines redirect destinations',()=>{expect(safeNext('/claim/abc')).toBe('/claim/abc');for(const path of ['//malicious.invalid','/admin/../site','https://example.org','/app\\escape'])expect(safeNext(path)).toBe('/app')})
})
