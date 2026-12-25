// Xing Tian: register the planted boots, not the centre of the raised axe.
// Atlas coordinates, foot relative to the crop, then world units per pixel.
export type FoeFrame=[number,number,number,number,number,number,number]
export const foeFrames={
    lord:{frames:[
        [   3,102,490,346,258,341,1/340],
        [ 499,127,525,322,298,315,1/350],
        [1094,  2,442,449,191,443,1/348],
        [   2,603,496,347,273,338,1/351],
        [ 500,605,518,365,277,348,1/358],
        [1029,601,507,351,264,341,1/346]
    ] as FoeFrame[]}
}
