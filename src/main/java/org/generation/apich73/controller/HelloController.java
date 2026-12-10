package org.generation.apich73.controller;
// Importamos SpringWeb:- SpringMVC - Asocia a peticiones de tipo GET con métodos de JAVA
import org.springframework.web.bind.annotation.GetMapping; // Asociar con un método
import org.springframework.web.bind.annotation.RestController;

@RestController
public class HelloController {
    @GetMapping("/hello")

    //Modificador de acceso, tipo de retorno, nombreMetodo, parámetros(si es necesario o no), {}
    public String imprimirHello(){ //Método publico que retorna un texto.
        return "Jelouuu CH73, Bienvenidos a los tiempos obscuros";
    }
}
