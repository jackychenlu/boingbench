// Just enough of UnityEngine to compile and run BoingPlayer.cs without Unity.
// Written from the public documentation. It proves the script is valid C# and calls things
// that exist by these names. It does not prove how Unity's physics behaves.
using System;
#pragma warning disable CS0649, CS0067

namespace UnityEngine
{
    [AttributeUsage(AttributeTargets.Class)] public class RequireComponent : Attribute { public RequireComponent(Type t) { } }
    public class Object { public static implicit operator bool(Object o) => o != null; }
    public class Component : Object
    {
        public Rigidbody2D body;
        public T GetComponent<T>() where T : class => body as T;
    }
    public class MonoBehaviour : Component { }
    public struct Vector2
    {
        public float x, y;
        public Vector2(float x, float y) { this.x = x; this.y = y; }
        public static Vector2 operator /(Vector2 v, float n) => new Vector2(v.x / n, v.y / n);
    }
    public struct Vector3
    {
        public float x, y, z;
        public Vector3(float x, float y, float z) { this.x = x; this.y = y; this.z = z; }
        public static Vector3 operator -(Vector3 a, Vector3 b) => new Vector3(a.x - b.x, a.y - b.y, a.z - b.z);
    }
    public struct Quaternion { public Vector3 euler; public static Quaternion Euler(float x, float y, float z) => new Quaternion { euler = new Vector3(x, y, z) }; }
    public class Transform : Component { public Vector3 localPosition, localScale; public Quaternion localRotation; }
    public enum RigidbodyInterpolation2D { None, Interpolate, Extrapolate }
    public enum CollisionDetectionMode2D { Discrete, Continuous }
    public struct ContactFilter2D { public float min, max; public void SetNormalAngle(float a, float b) { min = a; max = b; } }
    public class Rigidbody2D : Component
    {
        public float gravityScale; public bool freezeRotation;
        public RigidbodyInterpolation2D interpolation; public CollisionDetectionMode2D collisionDetectionMode;
#if UNITY_6000_0_OR_NEWER
        public Vector2 linearVelocity;
        public Vector2 Speed => linearVelocity;
#else
        public Vector2 velocity;
        public Vector2 Speed => velocity;
#endif
        public bool onFloor, onCeiling;
        public bool IsTouching(ContactFilter2D f) => f.min < 180f ? onFloor : onCeiling;
    }
    public static class Time { public static float fixedDeltaTime = 0.02f; }
#if !ENABLE_INPUT_SYSTEM
    public static class Input
    {
        public static float axis; public static bool down, held;
        public static float GetAxisRaw(string n) => axis;
        public static bool GetButton(string n) => held;
        public static bool GetButtonDown(string n) => down;
    }
#endif
}

namespace UnityEngine.InputSystem
{
    public class ButtonControl { public bool isPressed, wasPressedThisFrame; }
    public class Keyboard
    {
        public static Keyboard current = new Keyboard();
        public ButtonControl rightArrowKey = new ButtonControl(), leftArrowKey = new ButtonControl(), spaceKey = new ButtonControl();
    }
}
