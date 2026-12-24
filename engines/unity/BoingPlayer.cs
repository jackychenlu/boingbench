// @header
// Connects Boing.cs to a Rigidbody2D. Needs Unity 2021.2 or later.
//
//   Player (Rigidbody2D, a collider, this script)
//   |- View (empty object at the feet, so it squashes towards the floor)
//      |- your sprite
//
// For the shake, make the camera a child of an empty object, move that object to follow
// the player, and drag the camera into "Shaken Camera". When a blow lands, call boing.Hit().
// Give the player's collider a physics material with no friction, or it sticks to walls.
using System;
using UnityEngine;
#if ENABLE_INPUT_SYSTEM
using UnityEngine.InputSystem;
#endif

[RequireComponent(typeof(Rigidbody2D))]
public class BoingPlayer : MonoBehaviour
{
    public Boing boing = new Boing();
    public Transform view;
    public Transform shakenCamera;

    Rigidbody2D rb;
    ContactFilter2D floor;
    ContactFilter2D ceiling;
    Vector3 cameraHome;
    float axis;
    float asked;
    bool pressed;
    bool held;

    void Awake()
    {
        rb = GetComponent<Rigidbody2D>();
        rb.gravityScale = 0f;
        rb.freezeRotation = true;
        rb.interpolation = RigidbodyInterpolation2D.Interpolate;
        rb.collisionDetectionMode = CollisionDetectionMode2D.Continuous;
        floor.SetNormalAngle(45f, 135f);
        ceiling.SetNormalAngle(225f, 315f);
        if (shakenCamera) cameraHome = shakenCamera.localPosition;
    }

    void Update()
    {
#if ENABLE_INPUT_SYSTEM
        Keyboard keys = Keyboard.current;
        if (keys == null) return;
        axis = (keys.rightArrowKey.isPressed ? 1f : 0f) - (keys.leftArrowKey.isPressed ? 1f : 0f);
        held = keys.spaceKey.isPressed;
        pressed |= keys.spaceKey.wasPressedThisFrame;
#else
        axis = Input.GetAxisRaw("Horizontal");
        held = Input.GetButton("Jump");
        pressed |= Input.GetButtonDown("Jump");
#endif
    }

    void FixedUpdate()
    {
        float step = Time.fixedDeltaTime;
        if (rb.IsTouching(ceiling)) boing.BumpHead();
#if UNITY_6000_0_OR_NEWER
        float got = rb.linearVelocity.x;
#else
        float got = rb.velocity.x;
#endif
        // Told to move sideways, and the physics did not let it: that is a wall.
        if (MathF.Abs(asked) > 0.05f && MathF.Abs(got) < 0.01f) boing.BumpWall(MathF.Sign(asked));
        float dt = boing.Tick(step);
        float rise = boing.Move(dt, rb.IsTouching(floor), pressed, held);
        pressed = false;
        Vector2 velocity = new Vector2(boing.Run(dt, axis), rise) / step;
        asked = velocity.x;
#if UNITY_6000_0_OR_NEWER
        rb.linearVelocity = velocity;
#else
        rb.velocity = velocity;
#endif
        if (view) view.localScale = new Vector3(boing.ScaleX, boing.ScaleY, 1f);
        if (shakenCamera)
        {
            // The camera goes the opposite way to the picture.
            shakenCamera.localPosition = cameraHome - new Vector3(boing.ShakeX, boing.ShakeY, 0f);
            shakenCamera.localRotation = Quaternion.Euler(0f, 0f, boing.ShakeAngle);
        }
    }

    // Anything else that should freeze with the hit multiplies its speed by boing.TimeScale.
}
